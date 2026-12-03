import sys
import numpy as np
sys.path.insert(0, 'services/pvlib_research')
from gsa import _unit_sobol
w = np.array([1.0, 2.0, 3.0])
V_exact = float(np.sum(w**2)/12.0)
S_exact = (w**2)/np.sum(w**2)
def f(rows):
    return rows @ w
n, k = 4096, 3
for label, seedA, seedB in [('independent-draws', 7, 8), ('independent-draws-v2', 100, 200)]:
    A = _unit_sobol(n, k, seedA)
    B = _unit_sobol(n, k, seedB)
    ya, yb = f(A), f(B)
    V = float(np.var(np.concatenate([ya, yb]), ddof=1))
    yc = np.empty((k, n))
    for i in range(k):
        c = A.copy(); c[:, i] = B[:, i]; yc[i] = f(c)
    # Saltelli first-order: mean(Y_B*(Y_Ci - Y_A))/V
    s1 = [float(np.mean(yb*(yc[i]-ya)))/V for i in range(k)]
    # Jansen total: mean((Y_A - Y_Ci)^2)/(2V)
    st = [float(np.mean((ya-yc[i])**2))/(2*V) for i in range(k)]
    # product form S1: (mean(Y_A*Y_Ci) - f0^2)/V with f0 = grand mean
    f0sq = float(np.mean(np.concatenate([ya, yb])))**2
    s1p = [(float(np.mean(ya*yc[i])) - f0sq)/V for i in range(k)]
    print(label, 'V=%.4f (exact %.4f)' % (V, V_exact))
    print('  want S1=ST=', np.round(S_exact, 4))
    print('  S1 alt   =', np.round(s1, 4))
    print('  ST Jan   =', np.round(st, 4))
    print('  S1 prod  =', np.round(s1p, 4))
