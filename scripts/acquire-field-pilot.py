"""Lawful public measured-data candidate acquisition;NOT field qualification.
Default verifies pinned bytes;--fetch downloads only declared GitHub artifacts.
No project/weather/financial adoption. No calibration/time/boundary facts invented.
"""
import argparse,csv,hashlib,io,json,pathlib,subprocess
ROOT=pathlib.Path(__file__).resolve().parents[1];DEST=ROOT/'docs/reference-data/field-pilot'
COMMIT='028b31afadcb8bc8f4b7d6962a743a1a902fd6b7';REPO='pvlib/pvanalytics'
FILES={'serf-west-15min.csv':'pvanalytics/data/serf_west_15min.csv','rsf-ii.csv':'pvanalytics/data/nrel_RSF_II.csv','LICENSE.txt':'LICENSE','serf-source-example.py':'docs/examples/weather/module-temperature-check.py','rsf-source-example.py':'docs/examples/metrics/performance-ratio-nrel.py'}
p=argparse.ArgumentParser();p.add_argument('--fetch',action='store_true');a=p.parse_args();manifest=DEST/'manifest.json'
if a.fetch:
 DEST.mkdir(parents=True,exist_ok=True);records=[]
 for local,remote in FILES.items():
  obj=json.loads(subprocess.check_output(['gh','api',f'repos/{REPO}/contents/{remote}?ref={COMMIT}'],text=True))
  import base64
  data=base64.b64decode(obj['content']);blob=hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest();assert blob==obj['sha']
  (DEST/local).write_bytes(data);records.append(dict(path=str((DEST/local).relative_to(ROOT)),upstreamPath=remote,repository=REPO,commit=COMMIT,gitBlobSha1=blob,sha256=hashlib.sha256(data).hexdigest(),bytes=len(data),url=f'https://github.com/{REPO}/blob/{COMMIT}/{remote}'))
 manifest.write_text(json.dumps(dict(schemaVersion='public-field-candidate-v1',sourceRelease='pvanalytics v0.2.2',files=records,license='Upstream MIT license retained;no independent warranty of third-party data rights',scope='Public measured PVDAQ examples,candidates only;no qualified site yield/calibration/time traceability claim',automaticAdoption=False),indent=2)+'\n')
d=json.loads(manifest.read_text())
for r in d['files']:assert hashlib.sha256((ROOT/r['path']).read_bytes()).hexdigest()==r['sha256'],r['path']
rows={}
for name in ['serf-west-15min.csv','rsf-ii.csv']:
 data=list(csv.DictReader(io.StringIO((DEST/name).read_text())));assert len(data)==480
 rows[name]=dict(rows=len(data),firstTimestamp=data[0][''],lastTimestamp=data[-1][''],columns=list(data[0]),timezoneDeclaredInCsv=False,intervalBoundaryDeclaredInCsv=False)
result=dict(sourceCommit=COMMIT,filesVerified=len(d['files']),datasets=rows,status='CANDIDATE_ACQUIRED_NOT_ADMISSIBLE_FOR_FIELD_ACCEPTANCE',missing=['Original sensor calibration certificates,uncertainty and applicability dates','Authoritative timezone,interval labeling and clock synchronization','Exact equipment/configuration,measured module-vs-cell temperature and meter boundary mapping','QC/exclusion protocol and representative held-out operating coverage','Predeclared qualified acceptance thresholds and independent operator/reviewer'],modelAccuracyStatisticsProduced=False,reason='Do not score model accuracy using guessed time alignment or cell/module and equipment boundaries. Five January days cannot establish annual/seasonal accuracy.',automaticAdoption=False)
print(json.dumps(result,indent=2))
