import numpy as np, math
a,b=7.0,0.1
def ish(x): return np.sin(x[:,0])+a*np.sin(x[:,1])**2+b*x[:,2]**4*np.sin(x[:,0])
N=2_000_000; k=3
rng=np.random.default_rng(2024)
# total variance via MC on full domain
big=rng.random((N,k))*2*math.pi-math.pi
y=ish(big)
V=float(y.var(ddof=1)); mu=float(y.mean())
# first-order via Var(E[Y|Xi]) estimated by binning each variable into fine bins
def s1_bin(i, bins=200):
    xi=big[:,i]
    edges=np.quantile(xi, np.linspace(0,1,bins+1))
    edges[0]-=1e-9; edges[-1]+=1e-9
    idx=np.digitize(xi, edges)-1
    m=np.array([y[idx==b].mean() if np.any(idx==b) else mu for b in range(bins)])
    return float(m.var(ddof=1))
for i in range(k):
    print('S1[%d]=%.4f  (bin-MC)' % (i, s1_bin(i)/V))
print('V=%.4f  analytic V=%.4f' % (V, a*a/8 + b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5))
print('my test want_s1 was [0.558 0.442 0] -- recompute below if these differ')
