import numpy as np
import math
a, b = 7.0, 0.1
V_exact = a*a/8 + b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5
want_s1 = [(b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5)/V_exact, (a*a/8)/V_exact, 0.0]
want_st = [1-(a*a/8)/V_exact, (a*a/8)/V_exact, (2*b*b*math.pi**8/225)/V_exact]
def ishigami(x): return math.sin(x[0]) + a*math.sin(x[1])**2 + b*x[2]**4*math.sin(x[0])
def f(rows): return np.array([ishigami(r) for r in rows])
k, n = 3, 65536
s1_all=[]; st_all=[]
for seed in (12345, 999, 4242):
    rng = np.random.default_rng(seed)
    A = rng.random((n, k)); B = rng.random((n, k))
    ya = f(A); yb = f(B)
    V = float(np.var(np.concatenate([ya, yb]), ddof=1))
    f0sq = float(np.mean(ya*yb))
    s1=[]; st=[]
    for i in range(k):
        c = A.copy(); c[:, i] = B[:, i]; yi = f(c)
        s1.append((float(np.mean(ya*yi))-f0sq)/V)
        st.append(float(np.mean((ya-yi)**2))/(2*V))
    s1_all.append(s1); st_all.append(st)
    print('seed', seed, 'S1=', np.round(s1,3), 'err=%.3f' % max(abs(g-s) for g,s in zip(s1,want_s1)),
          '| ST=', np.round(st,3), 'err=%.3f' % max(abs(g-s) for g,s in zip(st,want_st)))
mean_s1 = np.mean(s1_all, axis=0); mean_st = np.mean(st_all, axis=0)
print('MEAN S1=', np.round(mean_s1,3), 'err=%.3f' % max(abs(g-s) for g,s in zip(mean_s1,want_s1)))
print('MEAN ST=', np.round(mean_st,3), 'err=%.3f' % max(abs(g-s) for g,s in zip(mean_st,want_st)))
