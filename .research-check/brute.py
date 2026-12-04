import numpy as np, math, sys
sys.path.insert(0,'services/pvlib_research')
n, k = 65536, 3
rng = np.random.default_rng(7)
A = rng.random((n,k)); B = rng.random((n,k))
w = np.array([1.0,2.0,3.0]); want_lin = w**2/np.sum(w**2)
a,b = 7.0,0.1
V_e = a*a/8 + b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5
want_ish_s1 = [0.316, 0.445, 0.000]   # 2M-MC truth
want_ish_st = [0.555, 0.448, 0.242]   # gsa.py current (matches bin-MC)
def lin(rows): return rows @ w
def ish(rows): return np.sin(rows[:,0])+a*np.sin(rows[:,1])**2+b*rows[:,2]**4*np.sin(rows[:,0])
for name, f, lo, hi, want in [
    ('linear', lin, 0.0, 1.0, want_lin),
    ('ishigami', ish, -math.pi, math.pi, want_ish_s1),
]:
    to = lambda r: lo + r*(hi-lo)
    ya = f(to(A)); yb = f(to(B))
    V = float(np.var(np.concatenate([ya,yb]), ddof=1))
    f0sq = float(np.mean(ya*yb))
    cand = {}
    c1=[]; c2=[]; c3=[]
    for i in range(k):
        c = A.copy(); c[:,i] = B[:,i]; yi = f(to(c))
        c1.append((float(np.mean(ya*yi))-f0sq)/V)          # product Ya
        c2.append((float(np.mean(yb*yi))-f0sq)/V)          # product Yb
        c3.append(float(np.mean(yb*(yi-ya)))/V)            # cov form
    cand['prod_Ya'] = c1; cand['prod_Yb'] = c2; cand['cov'] = c3
    print(name, 'want', np.round(want,3))
    for cn, vals in cand.items():
        err = max(abs(g-s) for g,s in zip(vals, want))
        print('   %-10s' % cn, np.round(vals,3), 'maxerr=%.3f' % err)
