import sys
import numpy as np
import math
sys.path.insert(0, 'services/pvlib_research')
from gsa import _unit_sobol
a, b = 7.0, 0.1
V = a*a/8 + b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5
S1_0 = (b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5)/V
def ishigami(x): return math.sin(x[0]) + a*math.sin(x[1])**2 + b*x[2]**4*math.sin(x[0])
k, n = 3, 32768
rng = np.random.default_rng(12345)
A = rng.random((n, k)); B = rng.random((n, k))
ya = np.array([ishigami(r) for r in A]); yb = np.array([ishigami(r) for r in B])
V = float(np.var(np.concatenate([ya, yb]), ddof=1))
f0sq_prod = float(np.mean(ya*yb))
f0sq_meansq = float(np.mean(np.concatenate([ya, yb])))**2
print('want S1[0]=%.4f' % S1_0, 'V=%.4f' % V)
variants = {
  'cov B(Ci-A)/V': lambda yi: float(np.mean(yb*(yi-ya)))/V,
  'prod (mean(ya*yi)-f0sq_prod)/V': lambda yi: (float(np.mean(ya*yi))-f0sq_prod)/V,
  'prod (mean(ya*yi)-f0sq_meansq)/V': lambda yi: (float(np.mean(ya*yi))-f0sq_meansq)/V,
  'cov E(Ya)E(yi) form': lambda yi: float(np.mean(ya*yi)-np.mean(ya)*np.mean(yi))/V,
}
for name, fn in variants.items():
    vals = [fn(np.array([ishigami(np.concatenate([A[j,:i], B[j,i:i+1], A[j,i+1:]])) for j in range(n)])) for i in range(k)]
    print('  %-32s S1=%s' % (name, np.round(vals, 3)))
