"""Independent pvlib regression; execute with an explicitly provisioned environment.
No production outputs are used as targets. Near floating threshold equalities are
covered separately by exact-rational policy tests, not asserted pandas equivalence.
"""
import json
import subprocess
import sys
import numpy as np
import pandas as pd
import pvlib

cases = []
for hours in [.25, .5, 1, 24]:
    for window in [hours, 3 * hours, 24]:
        for grace in [.04, 1, 2]:
            for threshold in [0, .75]:
                rain = [.3, .5] + [0.] * 80
                idx = pd.date_range('2025-01-01', periods=len(rain), freq=pd.Timedelta(hours=hours), tz='UTC')
                cases.append(dict(timezone='UTC', weatherQuality='assumed', parameterQuality='user_configured',
                    parameters=dict(cleaningThresholdMm=threshold, lossRatePerDay=.024, gracePeriodDays=grace,
                        maxLossFraction=.9, initialLossFraction=.1, rainAccumulationHours=window),
                    manualWashTimestamps=[],
                    steps=[dict(timestamp=t.isoformat(), rainfallMm=r, unsoiledEnergyWh=100) for t, r in zip(idx, rain)]))
# Exact minimized and annual witnesses supplied by the independent auditor.
for n in [3, 242, 8760]:
    idx = pd.date_range('2025-01-01T01:00:00Z', periods=n, freq='h')
    cases.append(dict(timezone='UTC', weatherQuality='assumed', parameterQuality='assumed',
        parameters=dict(cleaningThresholdMm=0, lossRatePerDay=.024, gracePeriodDays=.04,
            maxLossFraction=.9, initialLossFraction=.1, rainAccumulationHours=1),
        manualWashTimestamps=[], steps=[dict(timestamp=t.isoformat(), rainfallMm=r, unsoiledEnergyWh=100)
            for t,r in zip(idx,[.3,.5]+[0.]*(n-2))]))
# Bridge is a stdin/stdout adapter only, no reference calculations.
actual = json.loads(subprocess.check_output(['npx','tsx','scripts/kimber-comparison-bridge.ts'], input=json.dumps(cases), text=True))
max_delta = 0.
for case, out in zip(cases, actual, strict=True):
    p = case['parameters']
    idx = pd.DatetimeIndex([s['timestamp'] for s in case['steps']])
    ref = pvlib.soiling.kimber(pd.Series([s['rainfallMm'] for s in case['steps']], index=idx),
        cleaning_threshold=p['cleaningThresholdMm'], soiling_loss_rate=p['lossRatePerDay'],
        grace_period=p['gracePeriodDays'], max_soiling=p['maxLossFraction'], initial_soiling=p['initialLossFraction'],
        rain_accum_period=p['rainAccumulationHours'],
        manual_wash_dates=[pd.Timestamp(t).date() for t in case['manualWashTimestamps']] or None)
    assert out['status'] == 'computed'
    values = np.array([s['lossFraction'] for s in out['samples']])
    assert np.isfinite(values).all() and np.isfinite(ref).all()
    delta = float(np.max(np.abs(values-ref.to_numpy())))
    max_delta = max(delta,max_delta)
    assert delta < 1e-12, (p,delta)
    assert abs(out['energyWeightedLossFraction']-float(ref.mean())) < 2e-12
print(json.dumps(dict(python=sys.version, pvlib=pvlib.__version__, numpy=np.__version__, pandas=pd.__version__, cases=len(cases), maxLossFractionDelta=max_delta, annualLossPct=actual[-1]['energyWeightedLossFraction']*100, scope='Synthetic reference software agreement; not field validation or expression-gate closure')))
