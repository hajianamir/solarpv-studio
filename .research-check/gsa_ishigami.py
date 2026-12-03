"""Verify the shared Sobol GSA primitive against the Ishigami function.

Ishigami: f(x) = sin(x1) + 7*sin(x2)^2 + 0.1*x3^4*sin(x1), xi ~ U(-pi, pi).

Published exact indices (a=7, b=0.1):
  V       = a^2/8 + b*pi^4/5 + b^2*pi^8/18 + 1/2
  V1      = b*pi^4/5 + b^2*pi^8/18 + 1/2      -> S1 = V1/V
  V2      = a^2/8                              -> S2 = V2/V
  V3      = 0                                  -> S3 = 0
  ST1     = 1 - V2/V                            (x1 interacts with x3)
  ST2     = V2/V
  ST3     = 2*b^2*pi^8/225 / V                  (from the x3-x1 interaction)
Run WITHOUT numpy/scipy: the model itself is plain math; the sampler needs scipy.
"""
import math
import sys
sys.path.insert(0, "services/pvlib_research")
from gsa import sobol_indices

a, b = 7.0, 0.1
V = a * a / 8 + b * math.pi ** 4 / 5 + b * b * math.pi ** 8 / 18 + 0.5
S1, S2, S3 = (b * math.pi ** 4 / 5 + b * b * math.pi ** 8 / 18 + 0.5) / V, (a * a / 8) / V, 0.0
ST1, ST2, ST3 = 1 - (a * a / 8) / V, (a * a / 8) / V, (2 * b * b * math.pi ** 8 / 225) / V

def ishigami(x):
    return math.sin(x[0]) + a * math.sin(x[1]) ** 2 + b * x[2] ** 4 * math.sin(x[0])

bounds = [(-math.pi, math.pi)] * 3
res = sobol_indices(ishigami, bounds, 4096, 12345)
got_s1, got_st = res["s1"], res["st"]
print("evals=%d sumS1=%.4f sumST=%.4f" % (res["modelEvaluations"], res["sumS1"], res["sumST"]))
print("expected S1=[%.4f %.4f %.4f] ST=[%.4f %.4f %.4f]" % (S1, S2, S3, ST1, ST2, ST3))
print("got      S1=[%.4f %.4f %.4f] ST=[%.4f %.4f %.4f]" % tuple(got_s1 + got_st))

tol = 0.02
fails = []
for i, (want, got) in enumerate(zip((S1, S2, S3), got_s1)):
    if abs(want - got) > tol:
        fails.append("S1[%d] got %.4f want %.4f" % (i, got, want))
for i, (want, got) in enumerate(zip((ST1, ST2, ST3), got_st)):
    if abs(want - got) > tol:
        fails.append("ST[%d] got %.4f want %.4f" % (i, got, want))
# Sum rule sanity: sum(S1) <= 1 <= sum(ST)
if not (res["sumS1"] <= 1.05 and res["sumST"] >= 0.95):
    fails.append("sum rule violated sumS1=%.4f sumST=%.4f" % (res["sumS1"], res["sumST"]))

if fails:
    print("FAIL")
    for f in fails:
        print(" -", f)
    raise SystemExit(1)
print("PASS gsa Sobol indices match published Ishigami values within %.3f" % tol)
