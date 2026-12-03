import numpy as np, math
# Canonical Saltelli from a SINGLE 2N sequence, SALib-style.
# A = seq[:N], B = seq[N:2N]; AB_i uses cols 0..i from B, cols i..k from A
# (SALib: first i+1 columns from B, rest from A).
rng = np.random.default_rng(12345)
a, b = 7.0, 0.1
V_exact = a*a/8 + b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5
want_s1 = [(b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5)/V_exact, (a*a/8)/V_exact, 0.0]
want_st = [1-(a*a/8)/V_exact, (a*a/8)/V_exact, (2*b*b*math.pi**8/225)/V_exact]
def ishigami(x): return math.sin(x[0]) + a*math.sin(x[1])**2 + b*x[2]**4*math.sin(x[0])
def f(rows): return np.array([ishigami(r) for r in rows])
k, N = 3, 32768
from scipy.stats import qmc
seq = qmc.Sobol(d=k, scramble=True, seed=12345).random(2*N)
A = seq[:N]; B = seq[N:]
ya = f(A); yb = f(B)
V = float(np.var(np.concatenate([ya, yb]), ddof=1))
s1=[]; st=[]
for i in range(k):
    AB = np.array(A, copy=True); AB[:, i] = B[:, i]; yabi = f(AB)
    # SALib first order: mean(y_A * (y_ABi - y_B)) / V   [covariance form, A vs ABi]
    s1.append(float(np.mean(ya*(yabi-yb)))/V)
    # SALib total order (Jansen)
    st.append(float(np.mean((ya-yabi)**2))/(2*V))
print('want S1', np.round(want_s1,3))
print('got  S1', np.round(s1,3))
print('want ST', np.round(want_st,3))
print('got  ST', np.round(st,3))
