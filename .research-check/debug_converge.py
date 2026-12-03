import sys
import numpy as np
w = np.array([1.0, 2.0, 3.0])
want = w**2/np.sum(w**2)
def f(rows): return rows @ w
k = 3
# Centered-covariance S1: Cov(Y_A, Y_ABi) / V, using mean(Y_A)*mean(Y_ABi) centering
for n in (2048, 8192, 32768):
    rng = np.random.default_rng(7)
    A = rng.random((n, k)); B = rng.random((n, k))
    ya, yb = f(A), f(B)
    V = float(np.var(np.concatenate([ya, yb]), ddof=1))
    s1 = []; st = []
    for i in range(k):
        c = A.copy(); c[:, i] = B[:, i]; yi = f(c)
        cov = float(np.mean(ya*yi) - np.mean(ya)*np.mean(yi))
        s1.append(cov/V)
        st.append(float(np.mean((ya-yi)**2))/(2*V))
    print('n=%6d S1=%s' % (n, np.round(s1,4)), 'want', np.round(want,4))
