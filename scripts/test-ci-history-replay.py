"""Opt-in local reproduction of the CI historical-object dependency.
Requires npm ci in the repository. Refuses to overwrite an existing replay.
Not proof of a remote GitHub exception or native-platform acceptance.
"""
import pathlib,subprocess,json,shutil,time,argparse
p=argparse.ArgumentParser();p.add_argument('--workdir',default='.cache/pr59-depth-one');a=p.parse_args()
root=pathlib.Path.cwd();out=root/'docs/audit/pr59-followup-evidence';work=(root/a.workdir).resolve()
assert work.is_relative_to(root/'.cache'),'Replay directory must be inside repository .cache'
out.mkdir(parents=True,exist_ok=True)
assert not work.exists(),'Refuse overwriting prior replay'
subprocess.run(['git','clone','--no-local','--depth=1','--branch','arena/5cde4a22-solarpv-studio',root.as_uri(),str(work)],check=True)
(work/'node_modules').symlink_to(root/'node_modules',target_is_directory=True)
for name in ['.github/workflows/ci.yml','src/components/StructuralFoundationTab.tsx','scripts/test-financial-energy-quantiles-browser.ts','scripts/test-continuation-findings.ts']:
 shutil.copyfile(root/name,work/name)
cmd=['node','scripts/ci-command.mjs','npm','run','test:audit']
def run(label):
 t=time.monotonic()
 with (out/(label+'.txt')).open('w') as f:r=subprocess.run(cmd,cwd=work,stdout=f,stderr=subprocess.STDOUT,timeout=900)
 return dict(command=cmd,seconds=round(time.monotonic()-t,2),exitCode=r.returncode)
before=run('depth-one-audit')
assert before['exitCode']!=0
text=(out/'depth-one-audit.txt').read_text();assert '53d382174fe660313d8a2bae9d1cec2e30705b64' in text and ('Not a valid object' in text or 'bad object' in text or 'cat-file' in text),'Failure must reproduce historical-object absence,not unrelated breakage'
subprocess.run(['git','fetch','--unshallow','origin'],cwd=work,check=True)
for base in ['53d382174fe660313d8a2bae9d1cec2e30705b64','935b01acfb119ebbd0cc9f62fbb0e8a7278cf83b']:subprocess.run(['git','cat-file','-e',base+'^{commit}'],cwd=work,check=True)
after=run('full-history-audit')
(out/'shallow-replay.json').write_text(json.dumps(dict(before=before,after=after,qualification='Local isolated depth-one clone then full-history fetch,actual CI command with patched files and shared dependency installation;not a remote Actions pass'),indent=2)+'\n')
assert after['exitCode']==0
print('PASS absent-history failure reproduced; same audit command passes after full-history fetch',flush=True)
