import sys
import numpy as np
import math
# Definitive: test product-form S1 with Y_B (not Y_A) on BOTH linear and Ishigami.
# Linear: f=w.x on [0,1]; S1=ST=w^2/sum(w^2) exactly.
w = np.array([1.0, 2.0, 3.0])
want_lin = w**2/np.sum(w**2)
def flin(rows): return rows @ w
# Ishigami on [-pi,pi]^3
a,b = 7.0,0.1
V_e = a*a/8 + b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5
want_s1 = [(b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5)/V_e, (a*a/8)/V_e, 0.0]
want_st = [1-(a*a/8)/V_e, (a*a/8)/V_e, (2*b*b*math.pi**8/225)/V_e]
def fish(x): return math.sin(x[0]) + a*math.sin(x[1])**2 + b*x[2]**4*math.sin(x[0])
def fish_v(rows): return np.array([fish(r) for r in rows])
k, n = 3, 32768
for name, f, lo, hi, want_s1, want_st in [
    ('linear', flin, 0.0, 1.0, want_lin, want_lin),
    ('ishigami', fish_v, -math.pi, math.pi, want_s1, want_st),
]:
    rng = np.random.default_rng(7)
    A = rng.random((n,k)); B = rng.random((n,k))
    span = hi - lo
    to = lambda rows: lo + rows*span
    ya = f(to(A)); yb = f(to(B))
    V = float(np.var(np.concatenate([ya,yb]), ddof=1))
    f0sq = float(np.mean(ya*yb))
    s1=[]; st=[]
    for i in range(k):
        c = A.copy(); c[:,i] = B[:,i]; yi = f(to(c))
        s1.append((float(np.mean(yb*yi))-f0sq)/V)   # Y_B * Y_ABi
        st.append(float(np.mean((ya-yi)**2))/(2*V)) # Jansen
    print(name, 'want S1', np.round(want_s1,3), 'got', np.round(s1,3),
          '| want ST', np.round(want_st,3), 'got', np.round(st,3))
