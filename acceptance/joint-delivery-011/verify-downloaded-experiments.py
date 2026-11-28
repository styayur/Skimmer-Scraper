"""Check the public qualification ZIP's complete evidence index and the report's product identities."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('download',type=Path)
parser.add_argument('out',type=Path)
args=parser.parse_args()
root=args.download
manifest=json.loads((root/'release-manifest.json').read_bytes())
report=json.loads((root/'v0.11.0.json').read_bytes())
source='2636dcaa7a807c978d745938744dfcfa00758907'
assert manifest['sourceCommit']==report['sourceCommit']==source
assert report['portableSmokeMethod']=='executed'
test=report['formalForegroundQualification']
assert (test['completedSakura'],test['completedKinetic'],test['allOrdersPassed'])==(8,2,True)
assert test['archiveCommit']=='9849aa9f309198e899c10044d5040ec45a7e45eb'
assert report['windowsLifecycle']['webViewLaunches']==20
assert report['canonicalPages']['files']==105 and report['publicAudio']['endpointVerified'] and report['nativeAudio']['endpointVerified']
assert report['publicAudio']['meterSamples']==981 and report['nativeAudio']['meterSamples']==282
asset,=[a for a in manifest['assets'] if a.get('kind')=='qualification']
payload=root/asset['name']
sealed_manuscript='6c1168232f34eed99c89f7c2d3d34f43386806ecaf8dd49c5ea1b780a8076453'
actual={}
with ZipFile(payload) as archive:
    index=json.loads(archive.read('evidence-index.json'))
    assert index['sourceCommit']==source
    names=[r['path'] for r in index['files']]
    assert len(names)==len(set(names))
    expected=set('experiments/'+name for name in names)
    assert expected=={name for name in archive.namelist() if name.startswith('experiments/') and not name.endswith('/')}
    for entry in index['files']:
        name='experiments/'+entry['path']
        with archive.open(name) as stream:
            digest=hashlib.file_digest(stream,'sha256').hexdigest()
        assert digest==entry['sha256'],name
        actual[name]=digest
    identities={
        report['chineseReport']['archivePath']:sealed_manuscript,
        report['cityFlight']['movie']:'7b5aa8f40adbaf6173595ba26f1c8c2806bd2ec9bb4d3a480d6ccad9677071ad',
        report['publicPartnerHandoff']['evidence']:'ec4d24b55e1a7db160248019dd32ece43fc78ab345576fb379ae6b69665a66db',
    }
    for name,digest in identities.items():assert actual[name]==digest,name
    hardware=json.loads(archive.read(test['independentReadback']))
    assert hardware['source']==source and hardware['allRegressionLimitsMet'] and len(hardware['pairs'])==4
    archived_report=archive.read(report['chineseReport']['archivePath']).decode('utf-8')
    assert sum(line.startswith('## ') for line in archived_report.splitlines())==14
receipt={'source':source,'release':manifest['version'],'checkedIndexedPayloads':len(actual),
         'qualificationArchiveBytes':payload.stat().st_size,'qualificationArchiveSha256':asset['sha256'],
         'matchedChineseReportSha256':sealed_manuscript,'matchedProducts':identities,'formalComparisons':len(hardware['pairs']),
         'nativeLifecycleLaunches':report['windowsLifecycle']['webViewLaunches'],'siteFiles':report['canonicalPages']['files'],
         'audioSamples':{'desktop':report['nativeAudio']['meterSamples'],'web':report['publicAudio']['meterSamples']}}
with args.out.open('x',encoding='utf-8',newline='\n') as out:
    json.dump(receipt,out,indent=2)
    out.write('\n')
print(json.dumps(receipt))
