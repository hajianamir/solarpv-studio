import sys
import numpy as np
sys.path.insert(0, 'services/pvlib_research')
from gsa import _unit_sobol
w = np.array([1.0, 2.0, 3.0])
want = w**2/np.sum(w**2)
def f(rows): return rows @ w
k, n = 3, 4096
# Standard Saltelli: ONE 2n Sobol sequence, first half A, second half B.
seq = _unit_sobol(2*n, k, 7)
A, B = seq[:n], seq[n:]
ya, yb = f(A), f(B)
V = float(np.var(np.concatenate([ya, yb]), ddof=1))
f0sq = float(np.mean(ya*yb))
s1=[]; st=[]
for i in range(k):
    c = A.copy(); c[:, i] = B[:, i]; yi = f(c)
    s1.append((float(np.mean(ya*yi))-f0sq)/V)
    st.append(float(np.mean((ya-yi)**2))/(2*V))
print('single-seq product S1=', np.round(s1,4), 'want', np.round(want,4))
print('single-seq ST     =', np.round(st,4))
print('mean(ya*yb)=%.4f (f0^2=9)' % float(np.mean(ya*yb)))
