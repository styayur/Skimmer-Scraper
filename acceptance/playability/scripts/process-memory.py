"""Sample one Windows browser process group. Uses PSAPI working sets and WDDM byte gauges."""
import argparse
import ctypes as C
from ctypes import wintypes as W
from datetime import datetime, timezone
import json
import re
import sys
import time


class ProcessMemory(C.Structure):
    _fields_ = [
        ("cb", W.DWORD), ("page_faults", W.DWORD),
        ("peak_working_set", C.c_size_t), ("working_set", C.c_size_t),
        ("peak_paged_pool", C.c_size_t), ("paged_pool", C.c_size_t),
        ("peak_nonpaged_pool", C.c_size_t), ("nonpaged_pool", C.c_size_t),
        ("pagefile", C.c_size_t), ("peak_pagefile", C.c_size_t),
    ]


class PdhValue(C.Union):
    _fields_ = [("large", C.c_longlong), ("floating", C.c_double), ("string", W.LPWSTR)]


class FormattedCounter(C.Structure):
    _fields_ = [("status", W.DWORD), ("value", PdhValue)]


class CounterItem(C.Structure):
    _fields_ = [("name", W.LPWSTR), ("counter", FormattedCounter)]


def bind(dll, name, result, *arguments):
    fn = getattr(dll, name)
    fn.argtypes = arguments
    fn.restype = result
    return fn


def check_pdh(status, operation):
    if status:
        raise OSError(f"{operation} returned PDH status 0x{status:08x}")


def sample(pids, gpu_pid):
    start = time.perf_counter()
    kernel = C.WinDLL("kernel32", use_last_error=True)
    pdh = C.WinDLL("pdh")
    open_process = bind(kernel, "OpenProcess", W.HANDLE, W.DWORD, W.BOOL, W.DWORD)
    close_process = bind(kernel, "CloseHandle", W.BOOL, W.HANDLE)
    get_memory = bind(kernel, "K32GetProcessMemoryInfo", W.BOOL, W.HANDLE, C.POINTER(ProcessMemory), W.DWORD)
    open_query = bind(pdh, "PdhOpenQueryW", W.DWORD, W.LPCWSTR, C.c_size_t, C.POINTER(W.HANDLE))
    close_query = bind(pdh, "PdhCloseQuery", W.DWORD, W.HANDLE)
    add = bind(pdh, "PdhAddEnglishCounterW", W.DWORD, W.HANDLE, W.LPCWSTR, C.c_size_t, C.POINTER(W.HANDLE))
    collect = bind(pdh, "PdhCollectQueryData", W.DWORD, W.HANDLE)
    get_array = bind(pdh, "PdhGetFormattedCounterArrayW", W.DWORD, W.HANDLE, W.DWORD,
                     C.POINTER(W.DWORD), C.POINTER(W.DWORD), C.c_void_p)
    result = {"capturedUtc": datetime.now(timezone.utc).isoformat(), "gpuPid": gpu_pid, "workingSets": {},
              "summedWorkingSetBytes": None, "gpuProcessDedicatedBytes": None, "gpuProcessSharedBytes": None,
              "browserProcessCount": 0, "gpuCounterInstances": 0, "gpuInstances": {},
              "errors": []}
    processes = {}
    query = W.HANDLE()
    try:
        for pid in sorted(set(pids) | {gpu_pid}):
            handle = open_process(0x1000, False, pid)  # PROCESS_QUERY_LIMITED_INFORMATION
            if not handle:
                result["errors"].append(f"OpenProcess({pid}): {C.get_last_error()}")
                continue
            processes[pid] = handle
            counters = ProcessMemory()
            counters.cb = C.sizeof(counters)
            if get_memory(handle, C.byref(counters), counters.cb):
                result["workingSets"][pid] = counters.working_set
            else:
                result["errors"].append(f"GetProcessMemoryInfo({pid}): {C.get_last_error()}")
        result["browserProcessCount"] = len(result["workingSets"])
        if not result["errors"]:
            result["summedWorkingSetBytes"] = sum(result["workingSets"].values())
        if gpu_pid not in processes:
            return result
        check_pdh(open_query(None, 0, C.byref(query)), "PdhOpenQueryW")
        handles = {}
        for key, label in (("gpuProcessDedicatedBytes", "Dedicated Usage"), ("gpuProcessSharedBytes", "Shared Usage")):
            handle = W.HANDLE()
            check_pdh(add(query, rf"\GPU Process Memory(*)\{label}", 0, C.byref(handle)), label)
            handles[key] = handle
        check_pdh(collect(query), "PdhCollectQueryData")
        prefix = f"pid_{gpu_pid}_"
        for key, handle in handles.items():
            size, count = W.DWORD(), W.DWORD()
            # LARGE | NOSCALE returns the gauge in bytes without floating point rounding.
            fmt = 0x400 | 0x1000
            buffer = None
            for _ in range(4):
                status = get_array(handle, fmt, C.byref(size), C.byref(count), buffer)
                if status == 0x800007D2:  # PDH_MORE_DATA, including an instance-table resize
                    buffer = C.create_string_buffer(size.value)
                    continue
                check_pdh(status, key)
                break
            else:
                raise OSError(f"{key}: GPU instance table kept changing")
            values = {}
            if buffer is not None:
                for item in C.cast(buffer, C.POINTER(CounterItem))[:count.value]:
                    if not item.name.casefold().startswith(prefix):
                        continue
                    if item.counter.status not in (0, 1) or item.counter.value.large < 0:
                        raise OSError(f"{key}: invalid counter for {item.name}")
                    values[item.name] = item.counter.value.large
            result["gpuInstances"][key] = values
            if values:
                result[key] = sum(values.values())
            else:
                result["errors"].append(f"{key}: no WDDM instance for pid {gpu_pid}")
        groups = list(result["gpuInstances"].values())
        if groups[0].keys() != groups[1].keys():
            result["errors"].append("WDDM dedicated/shared instance sets differ")
        else:
            result["gpuCounterInstances"] = len(groups[0])
    except OSError as exc:
        result["errors"].append(str(exc))
    finally:
        if query:
            close_query(query)
        for handle in processes.values():
            close_process(handle)
        result["elapsedMs"] = round((time.perf_counter() - start) * 1000, 1)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--gpu-pid", required=True, type=int)
    parser.add_argument("--pids", nargs="*", default=[], help="Browser/renderer PIDs, comma or space separated")
    args = parser.parse_args()
    try:
        pids = {int(n) for arg in args.pids for n in re.split(r"[,\s]+", arg) if n}
    except ValueError:
        parser.error("--pids requires integer process IDs")
    if sys.platform != "win32" or any(pid <= 0 or pid > 0xffffffff for pid in pids | {args.gpu_pid}):
        parser.error("Windows and valid positive process IDs are required")
    print(json.dumps(sample(pids, args.gpu_pid), separators=(",", ":")))
