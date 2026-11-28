"""Sequential bounded local audit batches; preserves each attempt and its exit code.
Not a certification runner. No production credentials/data paths are supplied.
"""
import argparse,datetime,json,os,pathlib,signal,subprocess,time
p=argparse.ArgumentParser();p.add_argument('batch',choices=['engineering','contracts','browser','science','history','science-leaves']);a=p.parse_args()
batches={
'science-leaves':['test:science-b','test:physical:python','test:audit:thermal','test:study:python','test:cad:independent','test:container','test:native:safari'],
'history':['test:phase1','test:phase2','test:phase3','test:remediation','test:audit'],
'engineering':['test:phase1','test:phase2','test:phase3','test:physical:api','test:operational:energy','test:operational:study','test:operating:dispatch','test:pump:duty','test:uq:contract','test:uq:metrics','test:uq:worker','test:uq:archive','test:cad:audit','test:cad:evidence-review'],
'contracts':['test:dependencies','test:skills','test:accepted-audit','test:gateway','test:recovery','test:study:workflow','test:research:api','verify:rate-limit','verify:source-invariants','verify:engine-claims','test:ac-retirement','verify:f04','test:pdf','verify:exports','test:foundation','test:portfolio','test:advanced:dispatch'],
'browser':['test:browser','test:ui','test:remaining','test:phase1:browser','test:kimber:browser','test:browser:download','test:cad:browser'],
'science':['verify:references','verify:applied','verify:science-b','verify:science-d','verify:stefan','verify:spatial','verify:incoherent','verify:inventory','verify:coupling','verify:calibration','verify:battery-protocol','test:physical:python','test:audit:thermal','test:study:python','test:cad:independent','test:container']}
out=pathlib.Path('docs/audit/full-system-evidence');out.mkdir(parents=True,exist_ok=True)
def fresh(file):
 if not file.exists():return file
 n=2
 while file.with_name(file.stem+'-attempt'+str(n)+file.suffix).exists():n+=1
 return file.with_name(file.stem+'-attempt'+str(n)+file.suffix)
ledger=fresh(out/(a.batch+'-results.json'));results=[]
for name in batches[a.batch]:
 log=fresh(out/(name.replace(':','-')+'.txt'));started=datetime.datetime.now(datetime.timezone.utc).isoformat();t=time.monotonic()
 with log.open('w') as f:
  child=subprocess.Popen(['npm','run',name],stdout=f,stderr=subprocess.STDOUT,start_new_session=True)
  try:code=child.wait(timeout=480)
  except subprocess.TimeoutExpired:
   os.killpg(child.pid,signal.SIGTERM)
   try:child.wait(timeout=10)
   except subprocess.TimeoutExpired:os.killpg(child.pid,signal.SIGKILL);child.wait()
   code=124;f.write('\nAUDIT RUNNER TIMEOUT480s; result not established.\n')
 results.append(dict(command='npm run '+name,started=started,seconds=round(time.monotonic()-t,2),exitCode=code,status='PASS_EXIT_ONLY' if code==0 else 'NEEDS_TRIAGE',log=str(log)))
 ledger.write_text(json.dumps(results,indent=2)+'\n');print(name,code,results[-1]['seconds'],flush=True)
print('Batch complete; inspect assertions/warnings before assigning evidence status.',flush=True)
