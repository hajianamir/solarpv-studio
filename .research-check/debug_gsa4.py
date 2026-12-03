import sys
sys.path.insert(0, "services/pvlib_research")
from gsa import sobol_indices
w = [1.0, 2.0, 3.0]
def f(x):
    return sum(wi * xi for wi, xi in zip(w, x))
res = sobol_indices(f, [(0.0, 1.0), (0.0, 1.0), (0.0, 1.0)], 2048, 7)
print("got s1 =", [round(v, 5) for v in res["s1"]])
print("got st =", [round(v, 5) for v in res["st"]])
print("want   =", [round(v*v/12.0, 5) for v in w])
