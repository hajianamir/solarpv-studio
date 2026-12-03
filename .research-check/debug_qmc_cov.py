import sys
import numpy as np
sys.path.insert(0, 'services/pvlib_research')
from gsa import _unit_sobol
w = np.array([1.0, 2.0, 3.0])
want = w**2/np.sum(w**2)
def f(rows): return rows @ w
k = 3
print('QMC single 2n seq + covariance S1, convergence in n:')
for n in (2048, 4096, 8192, 16384):
    seq = _unit_sobol(2*n, k, 7)
    A, B = seq[:n], seq[n:]
    ya, yb = f(A), f(B)
    V = float(np.var(np.concatenate([ya, yb]), ddof=1))
    s1=[]; st=[]
    for i in range(k):
        c = A.copy(); c[:, i] = B[:, i]; yi = f(c)
        s1.append(float(np.mean(yb*(yi-ya)))/V)
        st.append(float(np.mean((ya-yi)**2))/(2*V))
    s1e=np.abs(np.array(s1)-want); ste=np.abs(np.array(st)-want)
    print('n=%6d S1=%s err=%.4f | ST=%s err=%.4f' % (n, np.round(s1,4), s1e.max(), np.round(st,4), ste.max()))
