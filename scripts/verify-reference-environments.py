"""Fail-closed isolated core/reference dependency identity check;no auto-install.
Additional packages explicitly installed for other tests are reported,not silently
substituted for exact requirements. No credentials/environment-variable dump.
"""
import argparse,hashlib,json,pathlib,re,subprocess
ROOT=pathlib.Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('--core',default=str(ROOT/'.cache/full-review-venv/bin/python'));p.add_argument('--reference',default=str(ROOT/'.cache/reference-env/bin/python'));p.add_argument('--output');a=p.parse_args()
def pins(path):
 result={}
 for line in path.read_text().splitlines():
  line=line.strip()
  if not line or line.startswith('#'):continue
  match=re.fullmatch(r'([A-Za-z0-9_.-]+)==([^\s;]+)',line)
  assert match,f'Unsupported requirement must be explicitly reviewed:{line}'
  name,version=match.groups();assert name not in result;result[name]=version
 return result
def inspect(python,requirements):
 script='''import sys,json,importlib.metadata as m
expected=json.load(sys.stdin);actual={};errors=[]
for name,wanted in expected.items():
 try:found=m.version(name)
 except m.PackageNotFoundError:found=None
 actual[name]=found
 if found!=wanted:errors.append(dict(name=name,expected=wanted,actual=found))
print(json.dumps(dict(executable=sys.executable,prefix=sys.prefix,basePrefix=sys.base_prefix,isolated=sys.flags.isolated,versions=actual,errors=errors)))'''
 result=json.loads(subprocess.check_output([python,'-I','-c',script],input=json.dumps(requirements),text=True));assert result['isolated']==1;assert result['prefix']!=result['basePrefix'],'Explicit virtual environment required';assert not result['errors'],result['errors'];return result
core=ROOT/'services/pvlib_study/requirements.txt';ref=ROOT/'services/pvlib_research/requirements-references.lock.txt'
c=inspect(a.core,pins(core));r=inspect(a.reference,pins(ref));assert pathlib.Path(c['prefix']).resolve()!=pathlib.Path(r['prefix']).resolve(),'Core and optional references must not share an environment'
result=dict(status='PASS',scope='Exact locked versions and isolated interpreter prefixes;not scientific/field qualification',core=c,reference=r,requirementsSha256={str(f.relative_to(ROOT)):hashlib.sha256(f.read_bytes()).hexdigest() for f in [core,ref]})
if a.output:pathlib.Path(a.output).write_text(json.dumps(result,indent=2)+'\n')
print('PASS isolated exact dependencies:core',len(c['versions']),'reference',len(r['versions']),'distinct virtualenv prefixes,no mismatches')
