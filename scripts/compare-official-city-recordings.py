"""Lay out the two official Seed 11 recording frames and preserve the original workflow ZIPs."""
import hashlib
import io
import json
from pathlib import Path
import subprocess
import time
from zipfile import ZipFile
from PIL import Image, ImageDraw, ImageFont

REPO="styayur/Skimmer-Scraper"
PREVIOUS="67a568705cd0cabe18d467f465ae745e784aa245"
FINAL="2636dcaa7a807c978d745938744dfcfa00758907"
OUT=Path("comparison")
OUT.mkdir()
def sha(data):
    return hashlib.sha256(data).hexdigest()
def api(s):
    return subprocess.check_output(["gh","api",f"repos/{REPO}/actions/"+s])
def capture(source,run,observer,tree):
    record=json.loads(api(f"runs/{run}"))
    assert record["head_sha"]==observer and record["path"]==".github/workflows/record-release-city-flight.yml"
    for attempt in range(50):
        items=json.loads(api(f"runs/{run}/artifacts"))["artifacts"]
        matches=[item for item in items if item["name"]=="kinetic-city-flight-"+source[:7] and not item["expired"]]
        if matches:
            break
        if json.loads(api(f"runs/{run}"))["status"]=="completed":
            raise ValueError("Recording ended without the named artifact")
        time.sleep(15)
    a,=matches
    raw=api(f"artifacts/{a['id']}/zip")
    assert len(raw)==a["size_in_bytes"] and "sha256:"+sha(raw)==a["digest"]
    original=OUT/("city-"+source[:7]+".zip")
    original.write_bytes(raw)
    with ZipFile(io.BytesIO(raw))as z:
        build=json.loads(z.read("build-info.json"))
        seal=json.loads(z.read("served-files.json"))
        receipt=json.loads(z.read("seed-11/kinetic-free-flight.json"))
        assert build==receipt["build"] and build["sourceCommit"]==seal["source"]==source and seal["treeSha256"]==tree
        video=z.read("seed-11/kinetic-free-flight.mp4")
        assert sha(video)==receipt["sha256"] and len(video)==receipt["byteLength"]
        picture=z.read("seed-11/flight.jpg")
        image=Image.open(io.BytesIO(picture)).convert("RGB")
        return image, dict(sourceCommit=source,observerCommit=observer,run=run,artifactId=a["id"],rawArchive=original.name,
            archiveBytes=len(raw),archiveSha256=sha(raw),siteTreeSha256=tree,screenshotSha256=sha(picture),
            movieSha256=sha(video),world=receipt["world"],viewport=receipt["viewport"],frames=receipt["frames"],
            seconds=receipt["seconds"],input=receipt["input"],captureMethod=receipt["method"],imageSize=list(image.size))
old,old_record=capture(PREVIOUS,46145198360,"036d24db4b99b6e42461a4976e8891a967b44728","a97acaf4a40bed31ea0c1c123aa0328a0a7dcef17b4ce50a1be665fac397b80f")
new,new_record=capture(FINAL,46156712729,"34431314b91e393a9f381c62dd2d55e5e0d815bc","c65cf3973d807e43c526b1a1f5b4b0e8de23c6e7c69493483b09f0a439811bf7")
assert old_record["world"]==new_record["world"] and old.size==new.size
width,height=new.size
margin,gap=34,24
canvas=Image.new("RGB",(2*width+2*margin+gap,height+210),"#f4f4ef")
draw=ImageDraw.Draw(canvas)
def font(size,bold=False):
    return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans"+("-Bold" if bold else "")+".ttf",size)
ink="#202a2f"
draw.text((margin,18),"Kinetic City free flight",font=font(40,True),fill=ink)
draw.text((margin,74),"Stable world  /  Generation 4  /  Seed 11",font=font(23),fill=ink)
for x,img,record,title in [(margin,old,old_record,"Earlier candidate"),(margin+width+gap,new,new_record,"Current candidate")]:
    canvas.paste(img,(x,122))
    draw.text((x,135+height),title+"   "+record["sourceCommit"][:12],font=font(24,True),fill=ink)
    draw.text((x,170+height),f"Hosted recording {record['run']}   /   {record['seconds']:g} seconds",font=font(19),fill="#43515a")
dest=OUT/"visual-comparison.jpg"
canvas.save(dest,"JPEG",quality=94,subsampling=0)
report=dict(sourceCommit=FINAL,previousSourceCommit=PREVIOUS,sourceFrames=[old_record,new_record],
    description="Original full frames from two separate hosted recordings of the official Web builds, placed side by side at native pixel size.",
    pixels=list(canvas.size),jpegSha256=sha(dest.read_bytes()))
(OUT/"visual-provenance.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
