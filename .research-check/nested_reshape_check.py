"""Standalone check of the nested reshape used by the sobol_qmc path.

The iid reference builds: outer (outer,1) * inner (outer,inner).
The sobol_qmc path draws an (outer*inner, 2) Sobol set, takes column 0 as the
epistemic factor reshaped to (outer,1) and column 1 as the aleatory factor
reshaped to (outer,inner). This check confirms that reshape is layout-correct
(without numpy) and that the variance decomposition behaves: positive within,
positive between, total = within + between.
"""
import math
import random
import statistics

def statistics_fmean(xs):
    return statistics.fmean(xs)

def statistics_pvariance(xs):
    return statistics.pvariance(xs)

random.seed(7)

def build_flat(n):
    # stand-in for a scrambled 2-D Sobol set: column0 slow, column1 fast
    return [(random.random(), random.random()) for _ in range(n)]

def reshape_qmc(flat, outer, inner):
    ep = [flat[i * inner][0] for i in range(outer)]  # column 0, row-major
    al = [[flat[i * inner + j][1] for j in range(inner)] for i in range(outer)]
    return ep, al

outer, inner = 8, 12
n = outer * inner
flat = build_flat(n)
ep, al = reshape_qmc(flat, outer, inner)

# Layout checks
assert all(abs(ep[i] - flat[i * inner][0]) < 1e-12 for i in range(outer)), "ep layout"
distinct_al = len({flat[i * inner + j][1] for i in range(outer) for j in range(inner)})
assert distinct_al == n, "aleatory factors must be distinct per cell: got %d of %d" % (distinct_al, n)

# Variance decomposition behaves on synthetic mean-1 factors
b = 1275.0
y = [[b * (1 + (ep[i] - 0.5)) * (1 + (al[i][j] - 0.5)) for j in range(inner)] for i in range(outer)]
means = [statistics_fmean(row) for row in y]
total = statistics_pvariance([v for row in y for v in row])
within = statistics_fmean([statistics_pvariance(row) for row in y])
between = statistics_pvariance(means)
print("within=%.6f between=%.6f total=%.6f reconc=%.2e" % (within, between, total, abs(total - within - between)))
assert within > 0, "within must be > 0 (distinct aleatory factors)"
assert between > 0, "between must be > 0"
assert abs(total - within - between) < 1e-9, "reconciliation"

print("PASS nested reshape layout + variance decomposition")