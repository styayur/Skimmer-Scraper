"""Recompute full-canvas comparisons from the lossless hosted artifacts using only CPU image decoding."""
import hashlib
import io
import json
from pathlib import Path
import sys
import zipfile

from PIL import Image, ImageChops


def sha(data):
    return hashlib.sha256(data).hexdigest()


def png(archive, role, label):
    with Image.open(io.BytesIO(archive.read(f"{role}/{label}.png"))) as im:
        assert im.mode == "RGBA"
        return im.transpose(Image.Transpose.FLIP_TOP_BOTTOM)


def difference(left, right):
    assert left.size == right.size
    if left.tobytes() == right.tobytes():
        return 0, 0
    channels = ImageChops.difference(left, right).split()
    maximum = channels[0]
    for channel in channels[1:]:
        maximum = ImageChops.lighter(maximum, channel)
    return (left.width * left.height - maximum.histogram()[0],
            sum(left.width * left.height - ch.histogram()[0] for ch in channels))


def save(path, data):
    path.write_bytes((json.dumps(data,indent=2)+"\n").encode())


def audit(folder):
    receipt = json.loads((folder/"acquisition.json").read_bytes())
    lanes = {}
    for archive_path in sorted(folder.glob("*.zip")):
        lane = archive_path.stem
        raw = archive_path.read_bytes()
        item, = [a for a in receipt["artifacts"] if a["name"] == "framebuffer-"+lane+"-"+receipt["id"]+"-"+str(receipt["attempt"])]
        assert sha(raw) == item["digest"].removeprefix("sha256:") and len(raw) == item["size_in_bytes"]
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            assert z.testzip() is None
            report = json.loads(z.read("comparison.json"))
            assert report["workflow"] == receipt["id"] and report["harness"] == receipt["harness"]
            build = json.loads(z.read("builds.json"))
            roles = report["plan"]["roles"]
            assert set(build) == set(roles.values())
            for role in set(roles.values()):
                assert build[role]["source"] == build[role]["productBuild"]["sourceCommit"] == report["plan"][role]
                assert build[role]["productBuild"]["dirty"] is False
                assert report["liveControls"][role]["entrySha256"] == build[role]["productEntry"]["sha256"]
            for fname in ("comparison.json", "adapter.json"):
                (folder/(lane+"-"+fname)).write_bytes(z.read(fname))
            if (folder/"builds.json").exists():
                assert (folder/"builds.json").read_bytes() == z.read("builds.json")
            else:
                (folder/"builds.json").write_bytes(z.read("builds.json"))

            observed = {role:json.loads(z.read(role+"/observations.json")) for role in roles}
            frame_names = [s["name"] for s in report["plan"]["steps"]]
            labels = frame_names + ["occlusion-normal","occlusion-bypass","occlusion-restored"]
            pairs = {"repeat":("base","base-repeat"),"requested-depth":("base","depth"),"AA-diagnostic":("base","presentation-aa-off")}
            if "factorial" in report:
                pairs.update({"stock-to-depth":("original-stock","standalone-depth"),
                              "stock-to-swap":("original-stock","base"),
                              "depth-to-combined":("standalone-depth","depth"),
                              "stock-to-combined":("original-stock","depth")})
            counts = {name:{"exact":0,"compared":0,"rgbaBytes":0,"changedPixels":0,"changedBytes":0} for name in pairs}
            for i,label in enumerate(labels):
                images = {role:png(z,role,label) for role in roles}
                for role,image in images.items():
                    row = (observed[role]["frames"][i] if i < len(frame_names)
                           else observed[role]["occlusion"][label.removeprefix("occlusion-")])
                    assert image.size == (row["width"],row["height"])
                    assert sha(image.tobytes()) == row["rgbaSha256"]
                for name,(left,right) in pairs.items():
                    pixels,bytes_changed = difference(images[left],images[right])
                    count = counts[name]
                    count["compared"] += 1
                    count["exact"] += int(pixels == 0)
                    count["rgbaBytes"] += images[left].width*images[left].height*4
                    count["changedPixels"] += pixels
                    count["changedBytes"] += bytes_changed
            occlusion = {}
            for role in roles:
                normal = png(z,role,"occlusion-normal")
                missing = difference(normal,png(z,role,"occlusion-bypass"))[0]
                restored = difference(normal,png(z,role,"occlusion-restored"))[0]
                occlusion[role] = {"bypassedChangedPixels":missing,"restoredChangedPixels":restored,
                                   "opaqueMaterials":observed[role]["occlusion"]["normal"]["materials"]}
            attachments = {}
            for role,data in observed.items():
                frames = data["frames"]
                first = frames[0]
                assert all(f["defaultFbo"] == first["defaultFbo"] and f["error"] == 0 for f in frames)
                attachments[role] = {"requested":data["initial"]["requested"],"effective":data["initial"]["effective"],
                    "granted":data["initial"]["attributes"],"defaultFbo":first["defaultFbo"],
                    "sceneDepthBits":sorted({f["sceneAttachment"]["depthBits"] for f in frames}),
                    "sceneSamples":sorted({f["sceneAttachment"]["samples"] for f in frames}),
                    "sceneColorBits":first["sceneAttachment"]["colorBits"],
                    "screenDrawsPerFrame":sorted({len(f["screenDraws"]) for f in frames}),
                    "screenVerticesPerDraw":sorted({d["count"] for f in frames for d in f["screenDraws"]}),
                    "screenDepthTest":sorted({d["depthTest"] for f in frames for d in f["screenDraws"]}),
                    "screenDepthMask":sorted({d["depthMask"] for f in frames for d in f["screenDraws"]}),
                    "framesWithDefaultDepthClear":sum(any(mask & 0x0100 for mask in f["screenClears"]) for f in frames),
                    "targetCounts":[sum(t["allocated"] for t in f["targets"]) for f in frames]}
            lanes[lane]={"adapter":json.loads(z.read("adapter.json"))["selected"],"browser":report["browser"],
                         "depthPassed":report["depthPassed"],"presentationAaPassed":report["presentationAaPassed"],
                         "pairs":counts,"occlusion":occlusion,"attachments":attachments,
                         "liveErrors":{role:v["errors"] for role,v in report["liveControls"].items()},
                         "rgbaImagesRead":len(labels)*len(roles)}
    assert len(lanes) == 4
    audited = {"workflow":receipt["id"],"harness":receipt["harness"],"lanes":lanes}
    save(folder/"audit.json",audited)
    print("Rehashed",sum(l["rgbaImagesRead"] for l in lanes.values()),"complete RGBA images from",len(lanes),"hosted artifacts.")
    for lane,data in lanes.items():
        print(lane,{k:str(v["exact"])+"/"+str(v["compared"]) for k,v in data["pairs"].items()}, data["occlusion"]["depth"])


if __name__ == "__main__":
    audit(Path(sys.argv[1]))
