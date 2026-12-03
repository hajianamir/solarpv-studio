import sys
import math
sys.path.insert(0, 'services/pvlib_research')
from gsa import sobol_indices
a, b = 7.0, 0.1
V = a*a/8 + b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5
S1 = [0.0]*3; ST = [0.0]*3
S1[0] = (b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5)/V
S1[1] = (a*a/8)/V
ST[0] = 1-(a*a/8)/V
ST[1] = (a*a/8)/V
ST[2] = (2*b*b*math.pi**8/225)/V
def ishigami(x):
    return math.sin(x[0]) + a*math.sin(x[1])**2 + b*x[2]**4*math.sin(x[0])
for n in (16384, 65536):
    res = sobol_indices(ishigami, [(-math.pi, math.pi)]*3, n, 12345)
    got_s1 = res['s1']; got_st = res['st']
    s1e = max(abs(g-s) for g,s in zip(got_s1, S1))
    ste = max(abs(g-s) for g,s in zip(got_st, ST))
    print('n=%6d sumS1=%.3f sumST=%.3f | S1err=%.4f STerr=%.4f' % (n, res['sumS1'], res['sumST'], s1e, ste))
    print('   got S1=', [round(v,3) for v in got_s1], 'want', [round(v,3) for v in S1])
    print('   got ST=', [round(v,3) for v in got_st], 'want', [round(v,3) for v in ST])
