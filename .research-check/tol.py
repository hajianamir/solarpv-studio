import sys
import numpy as np
w = np.array([1.0, 2.0, 3.0])
want = w**2/np.sum(w**2)
got_s1 = [0.0619, 0.2599, 0.742]
got_st = [0.0695, 0.2871, 0.6527]
print('S1 abs errors:', np.round(np.abs(np.array(got_s1)-want), 4))
print('ST abs errors:', np.round(np.abs(np.array(got_st)-want), 4))
print('S1 all <=0.02:', bool(np.all(np.abs(np.array(got_s1)-want)<=0.02)))
print('ST all <=0.02:', bool(np.all(np.abs(np.array(got_st)-want)<=0.02)))
