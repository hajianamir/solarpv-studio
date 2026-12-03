import sys
import numpy as np
import math
sys.path.insert(0, 'services/pvlib_research')
a, b = 7.0, 0.1
V_exact = a*a/8 + b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5
S1_0 = (b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5)/V_exact
S1_1 = (a*a/8)/V_exact
S1_2 = 0.0
def ishigami(x): return math.sin(x[0]) + a*math.sin(x[1])**2 + b*x[2]**4*math.sin(x[0])
k, n = 3, 32768
rng = np.random.default_rng(12345)
A = rng.random((n, k)); B = rng.random((n, k))
def f(rows): return np.array([ishigami(r) for r in rows])
ya = f(A); yb = f(B)
V = float(np.var(np.concatenate([ya, yb]), ddof=1))
ma, mb = float(np.mean(ya)), float(np.mean(yb))
variants = {
  'A: mean(ya*yci)-ma*mb': [],
  'B: mean(yb*yci)-ma*mb': [],
  'C: mean(ya*yci)-f0sq_prod': [],
}
for i in range(k):
    c = A.copy(); c[:, i] = B[:, i]; yi = f(c)
    variants['A: mean(ya*yci)-ma*mb'].append((float(np.mean(ya*yi))-ma*mb)/V)
    variants['B: mean(yb*yci)-ma*mb'].append((float(np.mean(yb*yi))-ma*mb)/V)
    variants['C: mean(ya*yci)-f0sq_prod'].append((float(np.mean(ya*yi))-float(np.mean(ya*yb)))/V)
print('want S1 =', [round(S1_0,3), round(S1_1,3), round(S1_2,3)])
for name, vals in variants.items():
    print('  %-28s' % name, np.round(vals, 3))
