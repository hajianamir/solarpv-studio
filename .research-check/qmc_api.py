import scipy.stats.qmc as qmc
print('has sobol_indices:', hasattr(qmc, 'sobol_indices'))
import scipy; print('scipy', scipy.__version__)
if hasattr(qmc, 'sobol_indices'):
    import inspect
    print(inspect.signature(qmc.sobol_indices))
