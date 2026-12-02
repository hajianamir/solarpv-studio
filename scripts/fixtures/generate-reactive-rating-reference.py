"""Independent Decimal ideal apparent-power-circle/PF reference.
Synthetic nameplates, not manufacturer data or standards/capability evidence.
P^2+Q^2=S^2, Q_requested=P*sqrt(1-PF^2)/PF; necessary P<=S*PF.
No production imports, executions or output copying.
"""
from decimal import Decimal as D, getcontext
from pathlib import Path
import json
import sys
getcontext().prec = 100
cases = []
for p, s in [('0', '5'), ('3', '5'), ('4', '5'), ('100', '100'), ('100', '125'), ('1e150', '1.25e150')]:
    for pf in ['1', '.9', '.8', '.6']:
        for direction in ['injecting_capacitive', 'absorbing_inductive']:
            active, apparent, factor = map(D, [p, s, pf])
            q_bound = (apparent**2 - active**2).sqrt()
            q = active * (1-factor**2).sqrt() / factor
            cases.append(dict(input=dict(schemaVersion='reactive-rating-request-v2', powerBoundary='same_ac_connection_point', operatingActivePowerMw=float(active),
                apparentNameplateMva=float(apparent), requestedPowerFactorMagnitude=float(factor), reactiveDirection=direction,
                ratingDeclaration=dict(source='Synthetic algebraic test fixture; not manufacturer evidence', recordId='circle-reference-v1', conditions='Ideal lossless S circle only')),
                expected=dict(idealCircleBoundMvar=float(q_bound), requestedMagnitudeMvar=float(q),
                    requestedSignedMvar=float(q if direction == 'injecting_capacitive' or q == 0 else -q),
                    idealCircleNecessaryConditionMet=active <= apparent*factor)))
result = dict(schemaVersion='reactive-circle-reference-v1', calculation=__doc__, equipmentEvidence=False,
    absoluteTolerance=1e-12, relativeTolerance=1e-12, cases=cases)
path = Path('scripts/fixtures/reactive-rating-reference.json')
text = json.dumps(result, indent=2, allow_nan=False) + '\n'
if '--check' in sys.argv:
    if path.read_text() != text: raise SystemExit('Reactive reference differs from independent regeneration')
else: path.write_text(text)
print(f'PASS {len(cases)} independent Decimal ideal-circle/PF references; not equipment capability validation')
