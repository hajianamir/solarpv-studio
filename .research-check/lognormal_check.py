"""Standalone check of the QMC lognormal marginal mapping used in project_uq sobol_qmc.

Mapping under test: exp(sigma * Phi^-1(u) - sigma^2 / 2), u in (0,1).
Target: mean 1.0, variance exp(sigma^2) - 1 (median-1 lognormal).
Pure standard library (statistics.NormalDist) so it runs without numpy/scipy.
"""
import math
import statistics
from statistics import NormalDist


def sample(u: float, sigma: float) -> float:
    z = NormalDist().inv_cdf(min(max(u, 1e-12), 1 - 1e-12))
    return math.exp(sigma * z - sigma * sigma / 2)


n = 200000
failures = []
for sigma in (0.3, 0.5):
    vals = [sample((i + 0.5) / n, sigma) for i in range(n)]
    mean = statistics.fmean(vals)
    var = statistics.pvariance(vals)
    target_var = math.expm1(sigma * sigma)
    print("sigma=%s mean=%.6f target_mean=1.0 var=%.6f target_var=%.6f" % (sigma, mean, var, target_var))
    if abs(mean - 1.0) > 0.005:
        failures.append("sigma=%s mean off by %s" % (sigma, mean - 1.0))
    if abs(var - target_var) > 0.01:
        failures.append("sigma=%s var off by %s" % (sigma, var - target_var))

if failures:
    print("FAIL", failures)
    raise SystemExit(1)
print("PASS lognormal marginal mapping (median-1, correct variance)")
