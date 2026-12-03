import sys
import numpy as np
import math
sys.path.insert(0, 'services/pvlib_research')
from gsa import sobol_indices
a, b = 7.0, 0.1
V = a*a/8 + b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5
want_s1 = [(b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5)/V, (a*a/8)/V, 0.0]
want_st = [1-(a*a/8)/V, (a*a/8)/V, (2*b*b*math.pi**8/225)/V]
def ishigami(x): return math.sin(x[0]) + a*math.sin(x[1])**2 + b*x[2]**4*math.sin(x[0])
for n in (16384, 32768, 65536):
    for seed in (12345, 999, 4242):
        res = sobol_indices(ishigami, [(-math.pi, math.pi)]*3, n, seed)
        s1e = max(abs(g-s) for g,s in zip(res['s1'], want_s1))
        ste = max(abs(g-s) for g,s in zip(res['st'], want_st))
        print('n=%6d seed=%5d S1=%s err=%.3f | ST err=%.3f' % (n, seed, [round(v,2) for v in res['s1']], s1e, ste))
