"""Independent SciPy quadrature + actual-pipeline sample comparison.
Requires scipy==1.17.1; run test-continuation-findings.ts first. Observed
production values are NEVER used to construct reference expectations.
"""
import json,math,pathlib,scipy
from scipy.integrate import quad
from scipy.stats import norm
assert scipy.__version__=='1.17.1'
eps=1e-5
lo,hi=norm.ppf(eps),norm.ppf(1-eps)
def loss(z):return min(15.,max(1.,4.*math.exp(.20*z)))
def moment(n):
 interior=quad(lambda z:loss(z)**n*norm.pdf(z),lo,hi,epsabs=1e-11,epsrel=1e-11)[0]
 return interior+eps*(loss(lo)**n+loss(hi)**n)
mean=moment(1);sd=math.sqrt(moment(2)-mean*mean)
assert abs(mean-4.080801873818515)<1e-10
assert abs(sd-.8243599616774959)<1e-9
rows=json.loads(pathlib.Path('.cache/continuation-soiling-observed.json').read_text())
max_loss=max_ratio=max_yield=0.
for r in rows:
 expected=loss(norm.ppf(r['p']))
 ratio=(1-expected/100)/.955
 expected_yield=1800*r['ghiFactor']*ratio
 max_loss=max(max_loss,abs(r['soilingPct']-expected))
 max_ratio=max(max_ratio,abs(r['soilingDerateRatio']-ratio))
 max_yield=max(max_yield,abs(r['trialYieldKwh']-expected_yield))
assert max_loss<1e-7
assert max_ratio<1e-8
assert max_yield<1e-5
observed_mean=sum(r['soilingPct'] for r in rows)/len(rows)
observed_sd=math.sqrt(sum((r['soilingPct']-observed_mean)**2 for r in rows)/len(rows))
result=dict(status='PASS',scipy=scipy.__version__,samples=len(rows),clampedTheoreticalMeanPct=mean,clampedTheoreticalSdPercentagePoints=sd,observedSeed42MeanPct=observed_mean,observedSeed42SdPercentagePoints=observed_sd,maxSampleLossDeltaPercentagePoints=max_loss,maxSampleRatioDelta=max_ratio,maxSampleYieldDeltaKwh=max_yield,referenceFactorAt4Pct=.96/.955,qualification='Input-conditioned independent mathematical comparison and quadrature,not empirical calibration or proof of project base-yield match. GHI is held at each actual sample to isolate soiling downstream sensitivity.')
print(json.dumps(result,indent=2))
