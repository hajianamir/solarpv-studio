"""Run original aggregate gates serially without the earlier480s campaign limit.
No gate assertions,inner timeouts or subprocess graphs are changed. Run on an
otherwise idle workspace after npm ci and the two documented isolated installs.
"""
import argparse,datetime,json,os,pathlib,signal,subprocess,time
p=argparse.ArgumentParser();p.add_argument('commands',nargs='+');p.add_argument('--timeout',type=int,default=14400);args=p.parse_args()
allowed={'verify:science-b','verify:science-d','verify:references','verify:applied','verify:incoherent','verify:inventory','verify:coupling','verify:calibration','verify:battery-protocol'}
assert all(c in allowed for c in args.commands),'Only explicit non-release scientific verification commands are permitted'
root=pathlib.Path.cwd();out=root/'docs/audit/reference-resolution-evidence';out.mkdir(parents=True,exist_ok=True)
env={**os.environ,'PATH':str(root/'.cache/full-review-venv/bin')+os.pathsep+os.environ['PATH'],'PVLIB_PYTHON':str(root/'.cache/full-review-venv/bin/python'),'PVLIB_REFERENCE_PYTHON':str(root/'.cache/reference-env/bin/python'),'PYBAMM_DISABLE_TELEMETRY':'true','REAL_INTERNET':'false','VITE_REAL_INTERNET':'false'}
for command in args.commands:
 stem=command.replace(':','-');n=1
 while (out/f'{stem}-attempt{n}.json').exists() or (out/f'{stem}-attempt{n}.txt').exists():n+=1
 log=out/f'{stem}-attempt{n}.txt';receipt=log.with_suffix('.json');started=datetime.datetime.now(datetime.timezone.utc).isoformat();tick=time.monotonic()
 print('START',command,'outer budget',args.timeout,'seconds',flush=True)
 with log.open('w') as f:
  proc=subprocess.Popen(['npm','run',command],env=env,stdout=f,stderr=subprocess.STDOUT,start_new_session=True)
  try:code=proc.wait(timeout=args.timeout);result='EXIT0_REVIEW_ASSERTIONS' if code==0 else 'FAILED_REQUIRES_TRIAGE'
  except subprocess.TimeoutExpired:
   os.killpg(proc.pid,signal.SIGTERM)
   try:proc.wait(timeout=10)
   except subprocess.TimeoutExpired:os.killpg(proc.pid,signal.SIGKILL);proc.wait()
   code=124;result='OUTER_TIMEOUT_NOT_ESTABLISHED'
 receipt.write_text(json.dumps(dict(command='npm run '+command,log=str(log.relative_to(root)),startedRuntimeClock=started,clockQualification='Session date2026-11-03;sandbox wall clock may differ,use durations and hashes',seconds=round(time.monotonic()-tick,2),outerBudgetSeconds=args.timeout,exitCode=code,result=result,node=subprocess.check_output(['node','--version'],text=True).strip(),corePython=env['PVLIB_PYTHON'],referencePython=env['PVLIB_REFERENCE_PYTHON']),indent=2)+'\n')
 print('END',command,'exit',code,'seconds',round(time.monotonic()-tick,2),flush=True)
 if code!=0:raise SystemExit(code)
