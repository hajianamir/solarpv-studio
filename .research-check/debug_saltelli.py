import sys
import numpy as np
sys.path.insert(0, "services/pvlib_research")
from gsa import _unit_sobol

# Additive linear model on unit box: Y = w.x, S_i = ST_i = w_i^2/sum(w^2), exactly.
w = np.array([1.0, 2.0, 3.0])
V_exact = float(np.sum(w ** 2) / 12.0)
S_exact = (w ** 2) / np.sum(w ** 2)

def f(rows):
    return rows @ w

n, k = 4096, 3
# ---- Design D1: single 2N sequence split in half (the textbook Saltelli split) ----
seq = _unit_sobol(2 * n, k, 7)
A, B = seq[:n], seq[n:]
ya, yb = f(A), f(B)
f0sq = float(np.mean(np.concatenate([ya, yb]))) ** 2
V = float(np.var(np.concatenate([ya, yb]), ddof=1))
yc = np.empty((k, n))
for i in range(k):
    c = A.copy(); c[:, i] = B[:, i]; yc[i] = f(c)
s1_a = [(float(np.mean(ya * yc[i])) - f0sq) / V for i in range(k)]   # Saltelli product form
st_a = [float(np.mean((ya - yc[i]) ** 2)) / (2 * V) for i in range(k)]  # Jansen
s1_b = [float(np.mean(yb * (yc[i] - ya))) / V for i in range(k)]       # alternative

print("V exact=%.5f sampled=%.5f" % (V_exact, V))
print("D1 single-seq split:")
print("  S1 product-form =", np.round(s1_a, 4), " want", np.round(S_exact, 4))
print("  S1 alt-form     =", np.round(s1_b, 4))
print("  ST Jansen       =", np.round(st_a, 4))
