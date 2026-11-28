// Standalone Windows x64 QA tool. Uses only the driver's current-metrics interface.
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <ADLX.h>
#include <IPerformanceMonitoring.h>

#include <algorithm>
#include <array>
#include <charconv>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <iomanip>
#include <limits>
#include <memory>
#include <optional>
#include <sstream>
#include <stdexcept>
#include <string>
#include <thread>

using namespace adlx;
using namespace std::chrono;
using Clock = steady_clock;

static std::string quote(const std::string& text) {
    std::ostringstream out;
    out << '"';
    for (const unsigned char c : text) {
        if (c == '"' || c == '\\') out << '\\' << c;
        else if (c < 32) out << "\\u" << std::hex << std::setw(4) << std::setfill('0') << unsigned(c);
        else out << c;
    }
    out << '"';
    return out.str();
}

static std::string code(std::optional<int> value) {
    return value ? std::to_string(*value) : "null";
}

static long long utcMs() {
    return duration_cast<milliseconds>(system_clock::now().time_since_epoch()).count();
}

static std::string asciiLower(std::string s) {
    for (char& c : s) if (c >= 'A' && c <= 'Z') c += 'a' - 'A';
    return s;
}

struct Failure {
    const char* stage;
    std::optional<int> adlx;
    std::optional<int> win32;
};

static void need(ADLX_RESULT rc, const char* stage, bool valid = true) {
    if (rc != ADLX_OK || !valid) throw Failure{stage, rc, {}};
}

struct Writer {
    HANDLE file;
    explicit Writer(const wchar_t* path)
        : file(CreateFileW(path, GENERIC_WRITE, FILE_SHARE_READ, nullptr, CREATE_NEW, FILE_ATTRIBUTE_NORMAL, nullptr)) {
        if (file == INVALID_HANDLE_VALUE) throw std::runtime_error("Cannot create new JSONL (Win32 " + std::to_string(GetLastError()) + ")");
    }
    ~Writer() { CloseHandle(file); }
    void line(std::string row) {
        row += '\n';
        DWORD bytes = 0;
        if (!WriteFile(file, row.data(), static_cast<DWORD>(row.size()), &bytes, nullptr) || bytes != row.size())
            throw std::runtime_error("JSONL write failed");
    }
};

template<class T> struct Release { void operator()(T* p) const { p->Release(); } };
template<class T> using Ref = std::unique_ptr<T, Release<T>>;
template<class T, class F> static Ref<T> get(F method, ADLX_RESULT& rc) {
    T* raw = nullptr;
    rc = method(&raw);
    return Ref<T>(raw);
}

struct Driver {
    HMODULE module = nullptr;
    ADLXTerminate_Fn terminate = nullptr;
    bool initialized = false;
    template<class F> F proc(const char* name) {
        auto address = GetProcAddress(module, name);
        if (!address) throw Failure{name, {}, static_cast<int>(GetLastError())};
        return reinterpret_cast<F>(address);
    }
    std::optional<int> close() {
        if (!initialized) return {};
        initialized = false;
        return terminate();
    }
    ~Driver() {
        close();
        if (module) FreeLibrary(module);
    }
};

struct Capability {
    std::optional<bool> supported;
    std::optional<int> queryCode;
    std::string json() const {
        const std::string value = !supported ? "null" : *supported ? "true" : "false";
        return "{\"supported\":" + value + ",\"code\":" + code(queryCode) + "}";
    }
};

template<class F> static Capability support(bool available, F query) {
    if (!available) return {};
    adlx_bool flag = false;
    ADLX_RESULT rc = query(&flag);
    return {rc == ADLX_OK ? std::optional<bool>(flag) : std::nullopt, rc};
}

struct Reading {
    const char* state;
    std::optional<int> result;
    std::optional<double> value;
    std::string json() const {
        std::ostringstream out;
        out << "{\"value\":";
        if (value) out << std::setprecision(std::numeric_limits<double>::max_digits10) << *value;
        else out << "null";
        out << ",\"state\":" << quote(state) << ",\"code\":" << code(result) << "}";
        return out.str();
    }
};

template<class T, class F> static Reading readValue(Capability cap, bool available, F getter) {
    if (!cap.supported) return {"support-unknown", {}, {}};
    if (!*cap.supported) return {"unsupported", {}, {}};
    if (!available) return {"sample-unavailable", {}, {}};
    T v{};
    const ADLX_RESULT rc = getter(&v);
    if (rc != ADLX_OK) return {"read-error", rc, {}};
    if (!std::isfinite(static_cast<double>(v))) return {"nonfinite", rc, {}};
    return {"ok", rc, static_cast<double>(v)};
}

static constexpr std::array<const char*, 4> fields{"clockMHz", "temperatureC", "powerW", "activityPct"};

template<class T> static std::string fieldJson(const std::array<T, 4>& values) {
    std::string out = "{";
    for (size_t i = 0; i < fields.size(); ++i) {
        if (i) out += ",";
        out += quote(fields[i]) + ":" + values[i].json();
    }
    return out + "}";
}

struct Adapter {
    Ref<IADLXGPU> gpu;
    adlx_uint index = 0;
    std::string name;
};

static Adapter selectGpu(IADLXSystem* system, Writer& out, const std::string& match) {
    ADLX_RESULT rc;
    auto gpus = get<IADLXGPUList>([&](auto pp) { return system->GetGPUs(pp); }, rc);
    need(rc, "GetGPUs", !!gpus);
    Adapter selected;
    unsigned matches = 0;
    for (auto i = gpus->Begin(); i != gpus->End(); ++i) {
        auto gpu = get<IADLXGPU>([&](auto pp) {return gpus->At(i, pp);}, rc);
        need(rc, "GPUList.At", !!gpu);
        const char *name = nullptr, *vendor = nullptr, *device = nullptr;
        rc = gpu->Name(&name);
        need(rc, "GPU.Name", name != nullptr);
        const auto vendorRc = gpu->VendorId(&vendor), deviceRc = gpu->DeviceId(&device);
        out.line("{\"record\":\"adapter\",\"index\":" + std::to_string(i) + ",\"name\":" + quote(name)
                 + ",\"vendorId\":" + (vendorRc == ADLX_OK && vendor ? quote(vendor) : "null")
                 + ",\"deviceId\":" + (deviceRc == ADLX_OK && device ? quote(device) : "null") + "}");
        if (asciiLower(name).find(asciiLower(match)) != std::string::npos) {
            ++matches;
            selected = {std::move(gpu), i, name};
        }
    }
    if (matches != 1) throw Failure{matches ? "ambiguous-adapter" : "adapter-not-found", {}, {}};
    return selected;
}

static bool sample(IADLXSystem* system, Writer& out, const std::string& match, int count, int interval) {
    auto selected = selectGpu(system, out, match);
    ADLX_RESULT rc;
    auto services = get<IADLXPerformanceMonitoringServices>([&](auto pp) {return system->GetPerformanceMonitoringServices(pp);}, rc);
    need(rc, "GetPerformanceMonitoringServices", !!services);
    auto caps = get<IADLXGPUMetricsSupport>([&](auto pp) {return services->GetSupportedGPUMetrics(selected.gpu.get(), pp);}, rc);
    const bool available = rc == ADLX_OK && !!caps;
    const std::array<Capability, 4> flags = {
        support(available, [&](auto p) {return caps->IsSupportedGPUClockSpeed(p);}),
        support(available, [&](auto p) {return caps->IsSupportedGPUTemperature(p);}),
        support(available, [&](auto p) {return caps->IsSupportedGPUPower(p);}),
        support(available, [&](auto p) {return caps->IsSupportedGPUUsage(p);})
    };
    out.line("{\"record\":\"capabilities\",\"index\":" + std::to_string(selected.index) + ",\"name\":" + quote(selected.name)
             + ",\"supportInterfaceCode\":" + code(rc) + ",\"fields\":" + fieldJson(flags) + "}");
    const auto start = Clock::now();
    int emitted = 0, readable = 0;
    long long slot = 0;
    while (slot < count) {
        std::this_thread::sleep_until(start + milliseconds(slot * interval));
        const auto begin = Clock::now();
        const auto wall = utcMs();
        auto metrics = get<IADLXGPUMetrics>([&](auto pp) {return services->GetCurrentGPUMetrics(selected.gpu.get(), pp);}, rc);
        const bool have = rc == ADLX_OK && !!metrics;
        adlx_int64 stamp = 0;
        std::optional<int> stampRc;
        if (have) stampRc = metrics->TimeStamp(&stamp);
        const std::array<Reading, 4> values = {
            readValue<adlx_int>(flags[0], have, [&](auto p) {return metrics->GPUClockSpeed(p);}),
            readValue<adlx_double>(flags[1], have, [&](auto p) {return metrics->GPUTemperature(p);}),
            readValue<adlx_double>(flags[2], have, [&](auto p) {return metrics->GPUPower(p);}),
            readValue<adlx_double>(flags[3], have, [&](auto p) {return metrics->GPUUsage(p);})
        };
        const auto end = Clock::now();
        std::ostringstream row;
        row << "{\"record\":\"sample\",\"slot\":" << slot << ",\"unixMs\":" << wall
            << ",\"elapsedMs\":" << duration_cast<milliseconds>(begin-start).count()
            << ",\"readUs\":" << duration_cast<microseconds>(end-begin).count() << ",\"currentCode\":" << rc
            << ",\"adlxTimestampMs\":" << (stampRc == ADLX_OK ? std::to_string(stamp) : "null")
            << ",\"timestampCode\":" << code(stampRc) << ",\"fields\":" << fieldJson(values) << "}";
        out.line(row.str());
        ++emitted;
        if (std::any_of(values.begin(), values.end(), [](const auto& r) {return r.value.has_value();})) ++readable;
        const auto nowMs = duration_cast<milliseconds>(Clock::now()-start).count();
        slot = std::max<long long>(slot + 1, nowMs / interval + 1);
    }
    out.line("{\"record\":\"summary\",\"emitted\":" + std::to_string(emitted) + ",\"skippedSlots\":" + std::to_string(count-emitted)
             + ",\"samplesWithValues\":" + std::to_string(readable) + ",\"endedUnixMs\":" + std::to_string(utcMs()) + "}");
    return readable > 0;
}

static int run(Writer& out, const std::string& match, int count, int interval) {
    out.line("{\"record\":\"session\",\"schema\":1,\"startedUnixMs\":" + std::to_string(utcMs()) +
             ",\"sdkVersion\":\"1.5.0.124\",\"sdkCommit\":\"d9f04a9bba022d6cf6333f005dd540b4ad19fb63\",\"intervalMs\":" +
             std::to_string(interval) + ",\"requestedSlots\":" + std::to_string(count) + ",\"adapterMatch\":" + quote(match) + "}");
    Driver driver;
    try {
        driver.module = LoadLibraryExW(L"amdadlx64.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);
        if (!driver.module) throw Failure{"LoadLibraryExW(System32/amdadlx64.dll)", {}, static_cast<int>(GetLastError())};
        auto version = driver.proc<ADLXQueryVersion_Fn>(ADLX_QUERY_VERSION_FUNCTION_NAME);
        auto initialize = driver.proc<ADLXInitialize_Fn>(ADLX_INIT_FUNCTION_NAME);
        driver.terminate = driver.proc<ADLXTerminate_Fn>(ADLX_TERMINATE_FUNCTION_NAME);
        const char* runtime = nullptr;
        const auto vrc = version(&runtime);
        out.line("{\"record\":\"runtime\",\"dll\":\"System32/amdadlx64.dll\",\"versionCode\":" + code(vrc)
                 + ",\"version\":" + (vrc == ADLX_OK && runtime ? quote(runtime) : "null") + "}");
        IADLXSystem* system = nullptr;
        const auto initRc = initialize(ADLX_FULL_VERSION, &system);
        driver.initialized = ADLX_SUCCEEDED(initRc);
        if (!driver.initialized || !system) throw Failure{"ADLXInitialize", initRc, {}};
        const bool any = sample(system, out, match, count, interval);
        const auto terminated = driver.close();
        out.line("{\"record\":\"end\",\"terminateCode\":" + code(terminated) + "}");
        return any && terminated == ADLX_OK ? 0 : 3;
    } catch (const Failure& e) {
        out.line("{\"record\":\"error\",\"stage\":" + quote(e.stage) + ",\"adlxCode\":" + code(e.adlx)
                 + ",\"win32Code\":" + code(e.win32) + ",\"terminateCode\":" + code(driver.close()) + "}");
        return 2;
    }
}

static int positive(const wchar_t* input) {
    std::wstring s(input);
    if (s.empty() || s.size() > 5 || s.find_first_not_of(L"0123456789") != std::wstring::npos) return -1;
    return std::stoi(s);
}

#ifdef SKIMMER_ADLX_TEST
int main() {
    int calls = 0;
    auto unused = [&](double*) { ++calls; return ADLX_FAIL; };
    auto absent = readValue<double>({false, ADLX_OK}, true, unused);
    auto missing = readValue<double>({{}, ADLX_FAIL}, true, unused);
    auto failedSample = readValue<double>({true, ADLX_OK}, false, unused);
    auto validZero = readValue<double>({true, ADLX_OK}, true, [](double* p) { *p = 0; return ADLX_OK; });
    auto failedGet = readValue<double>({true, ADLX_OK}, true, unused);
    auto nonfinite = readValue<double>({true, ADLX_OK}, true, [](double* p) { *p = NAN; return ADLX_OK; });
    auto unknown = support(true, [](adlx_bool* p) { *p = true; return ADLX_FAIL; });
    auto yes = support(true, [](adlx_bool* p) { *p = true; return ADLX_OK; });
    return !(calls == 1 && absent.json() == "{\"value\":null,\"state\":\"unsupported\",\"code\":null}"
             && !missing.value && !failedSample.value && !failedGet.value && failedGet.result == ADLX_FAIL && !nonfinite.value
             && validZero.value == 0 && !unknown.supported && yes.supported == true && quote("a\"\\\n") == "\"a\\\"\\\\\\u000a\"");
}
#else
int wmain(int argc, wchar_t** argv) {
    if (argc != 5) {
        std::fputs("Usage: skimmer-adlx.exe NEW.jsonl SLOTS INTERVAL_MS ADAPTER_NAME_FRAGMENT\n", stderr);
        return 64;
    }
    try {
        const int count = positive(argv[2]), interval = positive(argv[3]);
        const std::wstring wanted(argv[4]);
        if (count < 1 || count > 86400 || (interval != 1000 && interval != 2000) || wanted.empty() ||
            std::any_of(wanted.begin(), wanted.end(), [](wchar_t c) {return c < 32 || c > 126;})) return 64;
        const std::string match(wanted.begin(), wanted.end());
        Writer out(argv[1]);
        return run(out, match, count, interval);
    } catch (const std::exception& e) {
        std::fprintf(stderr, "%s\n", e.what());
        return 2;
    }
}
#endif
