import sys
sys.path.insert(0, "services/pvlib_research")
from gsa import sobol_indices

# EXACTLY the unit-test scenario: bounds (0,1), weights [1,2,3].
w = [1.0, 2.0, 3.0]
def f(x):
    return sum(wi * xi for wi, xi in zip(w, x))

res = sobol_indices(f, [(0.0, 1.0), (0.0, 1.0), (0.0, 1.0)], 2048, 7)
print("got  s1 =", [round(v, 5) for v in res["s1"]])
print("got  st =", [round(v, 5) for v in res["st"]])
print("want s1 =", [round(v*v/sum(t*t for t in w), 5) for v in w])
print("variance=", round(res["outputVariance"], 5), "expected", round(sum(v*v for v in w)/12.0, 5))
