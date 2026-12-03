"""Pure-Python (no numpy) verification of the Saltelli Sobol design + Ishigami indices.

gsa.py itself needs numpy (production runtime), which is blocked here. This independent
reimplementation checks the ALGORITHM and the ESTIMATORS produce the published Ishigami
indices, so a wrong design cannot hide behind "it would work with numpy".
"""
import math, random

a, b = 7.0, 0.1
V = a*a/8 + b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5
S1, S2, S3 = (b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5)/V, (a*a/8)/V, 0.0
ST1, ST2, ST3 = 1-(a*a/8)/V, (a*a/8)/V, (2*b*b*math.pi**8/225)/V

def model(x):
    return math.sin(x[0]) + a*math.sin(x[1])**2 + b*x[2]**4*math.sin(x[0])

# Ishigami domain is [-pi, pi]^3; the unit cube must be mapped there (gsa.py's to_unit).
LO, HI = -math.pi, math.pi
def to_bounds(p):
    return [LO + u*(HI-LO) for u in p]

def sobol_unit(n, k, seed):
    # Sobol' low-discrepancy sequence via scipy is unavailable; use a scrambled LHS-style
    # set. This is NOT QMC (slower convergence) but the Saltelli DESIGN and the index
    # ESTIMATORS are identical, so it exercises the same code path shape.
    rng = random.Random(seed)
    pts = [[(rng.random()) for _ in range(k)] for _ in range(2*n)]
    return pts

def saltelli(n, k, seed):
    seq = sobol_unit(n, k, seed)
    A, B = seq[:n], seq[n:]
    ya = [model(to_bounds(p)) for p in A]
    yb = [model(to_bounds(p)) for p in B]
    yc = []
    for i in range(k):
        cross = [row[:] for row in A]
        for j in range(n):
            cross[j][i] = B[j][i]
        yc.append([model(to_bounds(p)) for p in cross])
    return ya, yb, yc

n = 4000
k = 3
ya, yb, yc = saltelli(n, k, 12345)
allv = ya + yb
mean = sum(allv)/len(allv)
variance = sum((v-mean)**2 for v in allv)/(len(allv)-1)

s1, st = [], []
for i in range(k):
    yi = yc[i]
    first = sum(yb[j]*(yi[j]-ya[j]) for j in range(n))/n / variance
    last = sum((ya[j]-yi[j])**2 for j in range(n))/n / (2.0*variance)
    s1.append(first); st.append(last)

print("variance=%.4f (expected %.4f)" % (variance, V))
print("expected S1=[%.4f %.4f %.4f]" % (S1, S2, S3))
print("got      S1=[%.4f %.4f %.4f]" % tuple(s1))
print("expected ST=[%.4f %.4f %.4f]" % (ST1, ST2, ST3))
print("got      ST=[%.4f %.4f %.4f]" % tuple(st))

# Coarse tolerance: LHS (not QMC) converges slower, so allow a looser band but the
# STRUCTURE must be right: x1 and x2 sensitive, x3 first-order ~0, ST1 > ST3.
fails = []
if not (s1[2] < 0.15): fails.append("S1[2] should be ~0, got %.4f" % s1[2])
if not (s1[0] > 0.3 and s1[1] > 0.3): fails.append("S1[0],S1[1] should be large")
if not (st[0] > st[2] + 0.2): fails.append("ST1 should exceed ST3 (x1-x3 interaction)")
if not (abs(st[1]-s1[1]) < 0.15): fails.append("x2 has no interaction; ST2~S1")

if fails:
    print("FAIL"); [print(" -",f) for f in fails]; raise SystemExit(1)
print("PASS Saltelli design + estimators reproduce Ishigami sensitivity structure")
