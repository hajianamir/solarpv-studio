import sys
import numpy as np
sys.path.insert(0, "services/pvlib_research")

w = np.array([1.0, 2.0, 3.0])
def f(rows):
    return rows @ w
n, k = 4096, 3
rng = np.random.default_rng(7)
A = rng.random((n, k))
B = rng.random((n, k))
ya, yb = f(A), f(B)
V = float(np.var(np.concatenate([ya, yb]), ddof=1))
yc = np.empty((k, n))
for i in range(k):
    c = A.copy(); c[:, i] = B[:, i]; yc[i] = f(c)
# Saltelli covariance S1: mean(Y_B * (Y_Ci - Y_A)) / V
s1 = [float(np.mean(yb * (yc[i] - ya))) / V for i in range(k)]
st = [float(np.mean((ya - yc[i]) ** 2)) / (2 * V) for i in range(k)]
want = w ** 2 / np.sum(w ** 2)
print("want S1=ST=", np.round(want, 4))
print("got  S1    =", np.round(s1, 4))
print("got  ST    =", np.round(st, 4))
assert np.allclose(s1, want, atol=0.02), "S1 off"
assert np.allclose(st, want, atol=0.02), "ST off"
print("PASS additive linear model: S1==ST==exact with MC + covariance form")
