import sys
import numpy as np
sys.path.insert(0, "services/pvlib_research")
from gsa import _unit_sobol

w = np.array([1.0, 2.0, 3.0])
def f(rows):
    return rows @ w
n, k = 2048, 3
A = _unit_sobol(n, k, 7)
B = _unit_sobol(n, k, 8)
ya, yb = f(A), f(B)
print("mean(ya)=", round(float(ya.mean()),4), " (E[Y]=3)")
print("mean(yb)=", round(float(yb.mean()),4))
print("mean(ya*yb)=", round(float((ya*yb).mean()),4), " (f0^2, should be ~9)")
V = float(np.var(np.concatenate([ya, yb]), ddof=1))
print("V=", round(V,5), " (should be ~1.167)")
yc = np.empty((k,n))
for i in range(k):
    c = A.copy(); c[:,i] = B[:,i]; yc[i] = f(c)
for i in range(k):
    prod = float((ya*yc[i]).mean())
    s1 = (prod - float((ya*yb).mean()))/V
    print("i=%d mean(ya*yc)=%.4f  (prod-f0sq)/V=%.5f" % (i, prod, s1))
