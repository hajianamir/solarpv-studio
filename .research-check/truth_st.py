import numpy as np, math
a,b=7.0,0.1
def ish(x): return np.sin(x[:,0])+a*np.sin(x[:,1])**2+b*x[:,2]**4*np.sin(x[:,0])
N=1_000_000; k=3
rng=np.random.default_rng(2024)
big=rng.random((N,k))*2*math.pi-math.pi
y=ish(big); mu=float(y.mean()); V=float(y.var(ddof=1))
# ST_i via Var(E[Y|X_-i]) = 1 - Var(E[Y|X_-i])/V ; estimate by binning the OTHER two vars
def st_i(i, bins=120):
    others=[j for j in range(k) if j!=i]
    keys=(big[:,others[0]]+big[:,others[1]]).round(4)
    uniq, inv = np.unique(keys, return_inverse=True)
    means = np.array([y[inv==u].mean() for u in range(len(uniq))])
    return float(means.var(ddof=1))/V
print('V=%.4f' % V)
print('S1 truth (bin 200):', [round(s,3) for s in ([0.316,0.445,0.000])])
for i in range(k):
    print('ST[%d]=%.3f' % (i, st_i(i)))
