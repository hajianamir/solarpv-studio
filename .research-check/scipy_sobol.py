import scipy.stats.qmc as qmc
print('scipy qmc.sobol_indices:', hasattr(qmc, 'sobol_indices'))
import inspect
if hasattr(qmc, 'sobol_indices'):
    print('sig:', inspect.signature(qmc.sobol_indices))
    # use it on Ishigami
    import numpy as np, math
    def ishigami(x): return np.sin(x[:,0]) + 7*np.sin(x[:,1])**2 + 0.1*x[:,2]**4*np.sin(x[:,0])
    problem = {'num_vars':3,'bounds':[[-math.pi,math.pi]]*3}
    r = qmc.sobol_indices(problem, ishigami, n=4096, seed=7)
    print('S1=', np.round(r['S1'],3), 'ST=', np.round(r['ST'],3))
