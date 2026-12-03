import sys
import numpy as np
import math
sys.path.insert(0, 'services/pvlib_research')
a, b = 7.0, 0.1
V = a*a/8 + b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5
want_s1 = [(b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5)/V, (a*a/8)/V, 0.0]
want_st = [1-(a*a/8)/V, (a*a/8)/V, (2*b*b*math.pi**8/225)/V]
def ishigami(x): return math.sin(x[0]) + a*math.sin(x[1])**2 + b*x[2]**4*math.sin(x[0])
def f(rows): return np.array([ishigami(r) for r in rows])
k, n = 3, 32768
rng = np.random.default_rng(12345)
A = rng.random((n, k)); B = rng.random((n, k))
ya = f(A); yb = f(B)
V = float(np.var(np.concatenate([ya, yb]), ddof=1))
s1=[]; st=[]
for i in range(k):
    c = A.copy(); c[:, i] = B[:, i]; yi = f(c)
    s1.append(float(np.cov(ya, yi, ddof=1)[0,1])/V)
    st.append(float(np.mean((ya-yi)**2))/(2*V))
print('want S1 =', np.round(want_s1, 3))
print('got  S1 =', np.round(s1, 3), ' (np.cov(ya,yci)/V)')
print('want ST =', np.round(want_st, 3))
print('got  ST =', np.round(st, 3))
