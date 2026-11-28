"""Independent full-output fixtures for direct Kimber bookkeeping expressions.
Python standard library only. No TypeScript execution/import or application
numerical output. Fraction.from_float interprets the accepted binary64 values;
window/grace and loss equations follow documented Kimber policy. Descriptive
metadata is API contract, not scientific evidence. These fixtures do not close
nested-helper or inherited full-PR evidence gaps.
"""
import json
from datetime import datetime, timedelta, timezone
from fractions import Fraction as F
from pathlib import Path

IDS = ['09649da10da9', '219f4f027fc0', '2af80ad22604', '2b649c2071f8', '5828c193f6d9', '711d35820c98']
SOURCE = dict(title='Exact binary-input Kimber policy using Python fractions',
    url='https://docs.python.org/3/library/fractions.html', version='Python3.11 Fraction.from_float; Kimber2006 policy',
    locator='Fraction.from_float exact representation; right-closed rain window, strict threshold, positive grace per Kimber DOI10.1109/WCPEC.2006.279690; ADR-036 binary-input policy')
p = dict(cleaningThresholdMm=0, lossRatePerDay=.024, gracePeriodDays=.04,
    maxLossFraction=.9, initialLossFraction=.1, rainAccumulationHours=1)
steps=[dict(timestamp=(datetime(2025,1,1,tzinfo=timezone.utc)+timedelta(hours=i+1)).isoformat(timespec='milliseconds').replace('+00:00','Z'),rainfallMm=rain,unsoiledEnergyWh=100) for i,rain in enumerate([.3,.5,0,0])]
req=dict(timezone='UTC',weatherQuality='assumed',parameterQuality='user_configured',parameters=p,steps=steps,manualWashTimestamps=[])
raw=F.from_float(p['initialLossFraction']);last=None;losses=[]
for i,s in enumerate(steps):
    # Independent O(n^2) window reconstruction, not add/remove or bit decoding.
    rain=sum((F.from_float(t['rainfallMm']) for j,t in enumerate(steps[:i+1]) if i-j<p['rainAccumulationHours']),F())
    if i:raw+=F.from_float(p['lossRatePerDay'])/24
    if rain>F.from_float(p['cleaningThresholdMm']):last=i
    if last is not None and F(i-last)<F.from_float(p['gracePeriodDays'])*24:raw=F()
    losses.append(min(raw,F.from_float(p['maxLossFraction'])))
expected=dict(modelId='soiling_kimber_pvlib_0131',modelVersion='2.0.0',algorithmPolicy='exact-binary64-rain-window-v1',
    replayPolicy='recompute-raw-inputs-with-current-policy; not historical-output replay',referenceSoftware='pvlib-python 0.13.1',validationStatus='not_field_validated',
    units=dict(loss='fraction',rainfall='mm/interval',energy='Wh'),
    limitations='Site parameters required; positive grace; regular intervals; no missing-rain inference; no annual claim without a full-year energy series; strict threshold uses exact binary64 input sums, not decimal or guaranteed pandas rounding; restored raw inputs recompute under current policy',
    status='computed',quality=req['weatherQuality'],parameterQuality=req['parameterQuality'],timezone=req['timezone'],
    period=dict(start=steps[0]['timestamp'],end=steps[-1]['timestamp']),appliedParameters=p,
    samples=[dict(timestamp=s['timestamp'],lossFraction=float(loss)) for s,loss in zip(steps,losses)],
    energyWeightedLossFraction=float(sum(losses)/len(losses)),energyQuality='provided_complete')
for suffix in IDS:
    formula='src/engine/reference/kimberSeries.ts#calculateKimberSeries#'+suffix
    obj=dict(schemaVersion=1,formulaId=formula,independentOfImplementation=True,productionExport='calculateKimberSeries',inputs=[req],expected=expected,
        independentCalculation=__doc__+' Reproduce: python scripts/fixtures/physics/generate-kimber-exact-rational.py. All numeric losses/window decisions derived using Fraction; description fields are contract expectations only.',
        tolerances=dict(absolute=1e-12,relative=2e-12),referenceSource=SOURCE)
    Path('scripts/fixtures/physics/kimber-exact-'+suffix+'.json').write_text(json.dumps(obj,indent=2)+'\n')
print('Generated6independent rational fixtures; no application execution.')
