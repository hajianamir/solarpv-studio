import sys
import numpy as np
sys.path.insert(0, "services/pvlib_research")
from gsa import _unit_sobol

w = np.array([1.0, 2.0, 3.0])
def f(rows):
    return rows @ w
n, k = 2048, 3
rng = np.random.default_rng(7)
A = rng.random((n, k))
B = rng.random((n, k))
ya, yb = f(A), f(B)
print("INDEP-RANDOM: mean(ya*yb)=", round(float((ya*yb).mean()),4), "(f0^2=9)")
V = float(np.var(np.concatenate([ya, yb]), ddof=1))
f0sq = float((ya*yb).mean())
yc = np.empty((k,n))
for i in range(k):
    c = A.copy(); c[:,i] = B[:,i]; yc[i] = f(c)
s1 = [(float((ya*yc[i]).mean())-f0sq)/V for i in range(k)]
st = [float(((ya-yc[i])**2).mean())/(2*V) for i in range(k)]
print("want S1=ST=", np.round(w**2/np.sum(w**2),4))
print("got  S1     =", np.round(s1,4))
print("got  ST     =", np.round(st,4))

# Also test QMC design where B is a SHIFTED/SCRAMBLED independent copy
from scipy.stats import qmc
Aq = qmc.Sobol(d=k, scramble=True, seed=7).random(n)
Bq = qmc.Sobol(d=k, scramble=True, seed=1234567).random(n)
ya2, yb2 = f(Aq), f(Bq)
print("QMC-DIFFSEED: mean(ya*yb)=", round(float((ya2*yb2).mean()),4), "(f0^2=9)")
