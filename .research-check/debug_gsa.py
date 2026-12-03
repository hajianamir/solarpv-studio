import sys
sys.path.insert(0, "services/pvlib_research")
from gsa import sobol_indices
import numpy as np

w = [1.0, 2.0, 3.0]
def f(x):
    return sum(wi * xi for wi, xi in zip(w, x))

res = sobol_indices(f, [(0.0, 1.0)] * 3, 2048, 7)
print("s1 =", [round(v, 5) for v in res["s1"]])
print("st =", [round(v, 5) for v in res["st"]])
print("expected s1=st =", [round(v*v/sum(t*t for t in w), 5) for v in w])
print("variance =", res["outputVariance"], "expected", sum(v*v for v in w)/12.0)

# Direct diagnostic: rebuild the design and inspect marginal variances.
from gsa import _unit_sobol
n, k, seed = 2048, 3, 7
seq = _unit_sobol(2*n, k, seed)
A, B = seq[:n], seq[n:]
ya = np.array([f(r) for r in A])
yb = np.array([f(r) for r in B])
print("E[ya]=", ya.mean(), " (should be ~1.5 for w.x on unit box)")
print("Var(ya)=", ya.var(ddof=1), " Var(yb)=", yb.var(ddof=1))
