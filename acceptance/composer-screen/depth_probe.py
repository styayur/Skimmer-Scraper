"""Measure an explicit presentation-depth request on two real streamed scenes."""
import hashlib
import json
import os
import sys
import threading
import traceback
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

from measure import OUT, PLAN, Quiet, capture, pixels, save


def select_browser(playwright):
    windows = sys.platform == "win32"
    options = ["d3d11", "d3d11-warp", "swiftshader"] if windows else ["swiftshader"]
    attempts = []
    for backend in options:
        flags = ["--use-angle=" + backend, "--enable-webgl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"]
        browser = None
        try:
            browser = playwright.chromium.launch(args=flags)
            probe = browser.new_page()
            info = probe.evaluate("""() => {
              const gl = document.createElement('canvas').getContext('webgl2', {antialias:true,depth:true});
              if (!gl) return null;
              const ext = gl.getExtension('WEBGL_debug_renderer_info');
              return {renderer:ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
                samples:gl.getParameter(gl.SAMPLES),depthBits:gl.getParameter(gl.DEPTH_BITS)};
            }""")
            probe.close()
            attempts.append({"backend":backend,"flags":flags,"actual":info})
            if info and (backend == "swiftshader" or any(tag in str(info["renderer"]).lower() for tag in ("direct3d11","d3d11"))):
                save(OUT/"adapter.json", {"platform":sys.platform,"browser":browser.version,"attempts":attempts,"selected":info})
                return browser
        except Exception as exc:
            attempts.append({"backend":backend,"error":str(exc)})
        if browser:
            browser.close()
    save(OUT/"adapter.json", {"platform":sys.platform,"attempts":attempts,"selected":None})
    raise RuntimeError("No hosted WebGL2 presentation backend")


def live(browser, root, build, query):
    result = {"build":build,"errors":[]}
    context = browser.new_context(viewport={"width":800,"height":540}, locale="en-US")
    try:
        page = context.new_page()
        page.set_default_timeout(90000)
        page.on("pageerror", lambda err: result["errors"].append(str(err)))
        url = root+"/product-"+build+"/"
        page.goto(url+"?"+query)
        page.wait_for_function("window.__SKIMMER_SCRAPER__?.snapshot().ready")
        result["source"] = page.request.get(url+"build-info.json").json()
        entry = page.locator("script[type=module][src]").first.evaluate("e=>e.src")
        result["entrySha256"] = hashlib.sha256(page.request.get(entry).body()).hexdigest()
        assert result["source"]["sourceCommit"] == PLAN[build] and not result["source"]["dirty"]
        assert result["entrySha256"] == json.loads((Path("sites")/"builds.json").read_bytes())[build]["productEntry"]["sha256"]
        page.keyboard.press("f")
        page.locator("#advanced-flight-settings > summary").click()
        page.locator("#comfort-settings > summary").click()
        quality = page.locator("#quality-button")
        result["qualityLabels"] = [quality.inner_text()]
        quality.click()
        result["qualityLabels"].append(quality.inner_text())
        quality.click()
        result["qualityLabels"].append(quality.inner_text())
        assert result["qualityLabels"][0] == result["qualityLabels"][2] != result["qualityLabels"][1]
        page.keyboard.press("Escape")
        page.locator("#start-button").click()
        page.wait_for_function("window.__SKIMMER_SCRAPER__.snapshot().runTime > 0.15")
        snapshot = """() => {const s=window.__SKIMMER_SCRAPER__.snapshot();
          return {mode:s.mode,camera:s.cameraMode,boost:s.control.boost,position:s.position,
            time:s.runTime,companions:s.companions.length,seed:s.seed,theme:document.querySelector('#world-theme').value}}"""
        result["launch"] = page.evaluate(snapshot)
        page.keyboard.press("c")
        page.wait_for_function("window.__SKIMMER_SCRAPER__.snapshot().cameraMode === 'cockpit'")
        page.keyboard.down("Shift")
        page.wait_for_function("window.__SKIMMER_SCRAPER__.snapshot().control.boost")
        result["boost"] = page.evaluate(snapshot)
        page.keyboard.up("Shift")
        page.keyboard.press("c")
        page.wait_for_function("""() => {const s=window.__SKIMMER_SCRAPER__.snapshot();
          return s.cameraMode==='chase' && !s.control.boost}""")
        result["release"] = page.evaluate(snapshot)
        assert result["launch"]["mode"] == result["release"]["mode"] == "running"
        assert result["launch"]["camera"] == "chase" and result["launch"]["companions"] == 3
        assert result["launch"]["theme"] == ("kinetic-city" if "kinetic-city" in query else "city")
        assert result["launch"]["position"] != result["release"]["position"]
    except Exception:
        result["errors"].append(traceback.format_exc())
    finally:
        context.close()
    save(OUT/("live-"+build+".json"),result)
    return result


def assess(role, base, other, reference="base"):
    failures = []
    rows = []
    def require(condition, label):
        if not condition:
            failures.append(label)
    require(not base["errors"] and not other["errors"], "collection")
    require(len(base["frames"]) == len(other["frames"]) == len(PLAN["steps"]), "complete frame schedule")
    if not base.get("initial") or not other.get("initial"):
        return {"failures":failures,"frames":rows,"passed":False}
    first, current = base["initial"], other["initial"]
    aa_off = role == "presentation-aa-off"
    depth = role in ("depth", "standalone-depth")
    for key in ("threeRevision","renderer","vendor","settings","geometry","spawn","worldStats","dpr","passFlags","initialTargets","supportedSamples"):
        require(first[key] == current[key], "initial "+key)
    require(first["threeRevision"] == "187" and len(current["geometry"]) == 9, "locked Three and nine streamed chunks")
    require(first["requested"]["depth"] and first["requested"]["antialias"],"base context request")
    require(current["requested"] == {**first["requested"],"depth":not depth}, "product depth and AA request")
    require(current["effective"] == {**current["requested"],"antialias":not aa_off}, "test-only request")
    require(current["attributes"] == {**first["attributes"],"depth":not depth,"antialias":not aa_off}, "granted context")
    for a,b in zip(base["frames"],other["frames"]):
        name = a["name"]
        for k in ("name","quality","time","state","camera","projection","draw","width","height","pixelRatio","geometries","textures",
                  "bloom","shadow","targets","renderTargets","before","after","outputToScreen","outputNeedsSwap","sceneAttachment","screenDraws","screenClears"):
            require(a[k] == b[k], name+" "+k)
        fa,fb = a["defaultFbo"],b["defaultFbo"]
        require(fa["depthBits"] > 0 and fa["samples"] > 0 and fa["sampleBuffers"] > 0, name+" base attachments")
        expected = {**fa, "depthBits":0 if depth else fa["depthBits"]}
        if aa_off:
            expected.update(samples=0,sampleBuffers=0)
        require(fb == expected, name+" actual default framebuffer")
        require(b["antialias"] is (not aa_off) and b["error"] == 0, name+" context validity")
        require(len(b["screenDraws"]) == 1 and b["screenDraws"][0]["mode"] == 4 and b["screenDraws"][0]["count"] == 3,
                name+" single triangle on default framebuffer")
        scene = b["sceneAttachment"]
        require(scene["offscreen"] and scene["complete"] and scene["depthBits"] == 24 and scene["samples"] == 0 and scene["colorBits"] == [16]*4,
                name+" actual RenderPass framebuffer")
        attached = [t for t in b["targets"] if t["allocated"]]
        require(attached and all(t["complete"] and t["floatColor"] and t["colorBits"] == [16]*4 and
            t["depthBits"] == 24 and t["rbFormat"] == 0x81A6 and t["samples"] == 0 for t in attached), name+" queried HDR storage")
        require(b["outputToScreen"] is (b["control"] == "screen"), name+" pass destination")
        require(all(hi > lo for lo,hi in b["channelExtrema"][:3]), name+" visible image")
        diff = pixels(reference,role,name)
        require(diff.get("different") == 0 and a["rgbaSha256"] == b["rgbaSha256"], name+" exact canvas RGBA")
        rows.append({"name":name,"width":b["width"],"height":b["height"],"rgbaSha256":b["rgbaSha256"],"pixels":diff,
                     "defaultFbo":fb,"scene":scene,"screenDraws":b["screenDraws"],"screenClears":b["screenClears"]})
    sensitivity = {}
    if set(other.get("occlusion",{})) == set(base.get("occlusion",{})) == {"normal","bypass","restored"}:
        for mode in ("normal","bypass","restored"):
            a,b = base["occlusion"][mode],other["occlusion"][mode]
            same = pixels(reference,role,"occlusion-"+mode)
            require(b["materials"] == a["materials"] > 0 and b["error"] == 0, "occlusion materials "+mode)
            require(same.get("different") == 0 and a["rgbaSha256"] == b["rgbaSha256"], "exact occlusion "+mode)
            sensitivity[mode] = same
        bypass = pixels(role,role,"occlusion-normal","occlusion-bypass")
        restored = pixels(role,role,"occlusion-normal","occlusion-restored")
        require(bypass["different"] > 0 and restored["different"] == 0, "real occlusion bypass and restoration")
        sensitivity.update(bypassDifference=bypass,restoredDifference=restored)
    else:
        failures.append("incomplete occlusion controls")
    return {"passed":not failures,"failures":failures,"frames":rows,"occlusion":sensitivity}


def compare_swap(runs, reference, optimized):
    failures, rows = [], []
    a,b = runs[reference],runs[optimized]
    if a["errors"] or b["errors"] or len(a["frames"]) != len(b["frames"]) or len(a["frames"]) != len(PLAN["steps"]):
        return {"passed":False,"failures":["incomplete paired scenes"],"frames":[]}
    for left,right in zip(a["frames"],b["frames"]):
        name = left["name"]
        fields = ("name","quality","time","state","camera","projection","draw","width","height","pixelRatio","geometries",
                  "bloom","shadow","antialias","screenDraws","screenClears")
        if any(left[k] != right[k] for k in fields):
            failures.append(name+" scene, input or draw")
        direct = right["control"] == "screen"
        if not left["outputNeedsSwap"] or right["outputNeedsSwap"] == direct:
            failures.append(name+" terminal and offscreen swap")
        before = sum(t["allocated"] for t in left["targets"])
        after = sum(t["allocated"] for t in right["targets"])
        if name in ("second","third","flight","resize-second","resize-third","high-second","high-third","balanced-second"):
            if not (before == 2 and after == 1):
                failures.append(name+" native composer target count")
        elif name in ("offscreen","appended-copy","screen-return") and not before == after == 2:
            failures.append(name+" offscreen and subsequent-pass targets")
        diff = pixels(reference,optimized,name)
        if diff["different"] or left["rgbaSha256"] != right["rgbaSha256"]:
            failures.append(name+" RGBA")
        rows.append({"name":name,"stockTargets":before,"swapTargets":after,"pixels":diff})
    for mode in ("normal","bypass","restored"):
        if pixels(reference,optimized,"occlusion-"+mode)["different"]:
            failures.append("occlusion "+mode+" RGBA")
    return {"passed":not failures,"failures":failures,"frames":rows}


def run():
    OUT.mkdir(exist_ok=True)
    theme = os.environ["SCENE"]
    query = PLAN["themes"][theme]
    with ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory="sites")) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        root = f"http://127.0.0.1:{server.server_port}"
        browser = select_browser(pw)
        try:
            runs = {}
            for role,build in PLAN["roles"].items():
                extra = "&presentationAA=off" if role=="presentation-aa-off" else ""
                runs[role] = capture(browser,role,root+"/"+build+"/?"+query+extra)
                print(role,len(runs[role]["frames"]),runs[role]["errors"],flush=True)
            results = {role:assess(role,runs["base"],runs[role]) for role in ("base-repeat","depth","presentation-aa-off")}
            factorial = {
                "stock-to-depth":assess("standalone-depth",runs["original-stock"],runs["standalone-depth"],reference="original-stock"),
                "stock-to-swap":compare_swap(runs,"original-stock","base"),
                "depth-to-combined":compare_swap(runs,"standalone-depth","depth"),
                "stock-to-combined":compare_swap(runs,"original-stock","depth"),
            }
            controls = {build:live(browser,root,build,query) for build in dict.fromkeys(PLAN["roles"].values())}
            passed = (results["base-repeat"]["passed"] and results["depth"]["passed"] and all(v["passed"] for v in factorial.values())
                      and all(not c["errors"] for c in controls.values()))
            report = {"workflow":os.environ["GITHUB_RUN_ID"],"attempt":os.environ["GITHUB_RUN_ATTEMPT"],"harness":os.environ["GITHUB_SHA"],
                      "scene":theme,"query":query,"plan":PLAN,"browser":browser.version,"comparisons":results,
                      "factorial":factorial,"liveControls":controls,"depthPassed":passed,"presentationAaPassed":results["presentation-aa-off"]["passed"]}
            save(OUT/"comparison.json",report)
            print({k:v["failures"] for k,v in results.items()},flush=True)
            print("source pairs",{k:v["failures"] for k,v in factorial.items()},flush=True)
            print("live", {k:v["errors"] for k,v in controls.items()},flush=True)
            return passed
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    raise SystemExit(0 if run() else 1)
