"""Deterministic oracle for Ishigami Sobol indices (no sampling, no numpy).

Grounds the EXPECTED values in an independent computation rather than trusting the
published constants. Uses exact 1-D Gauss-Legendre products for the conditional
variances E[Var(Y|Xi)] and E[Var(Y|X_-i)], which define S1 and ST.
"""
import math

a, b = 7.0, 0.1
# 64-point Gauss-Legendre on [-1,1], mapped to [-pi,pi].
def gauss_legendre_64():
    # Classic nodes/weights via Newton iteration on Legendre P_n.
    n = 64
    nodes = []
    weights = []
    for i in range(1, n + 1):
        x = math.cos(math.pi * (i - 0.25) / (n + 0.5))
        for _ in range(100):
            p0, p1 = 1.0, x
            for m in range(2, n + 1):
                p2 = ((2 * m - 1) * x * p1 - (m - 1) * p0) / m
                p0, p1 = p1, p2
            dp = n * (x * p1 - p0) / (x * x - 1)
            x -= p1 / dp
        nodes.append(x)
        w = 2 / ((1 - x * x) * dp * dp)
        weights.append(w)
    return nodes, weights

nx, w1 = gauss_legendre_64()
# Map node/weight from [-1,1] to [-pi,pi]
xs = [math.pi * t for t in nx]
ws = [math.pi * w for w in w1]

def f(x1, x2, x3):
    return math.sin(x1) + a * math.sin(x2) ** 2 + b * x3 ** 4 * math.sin(x1)

def E_over(fn):
    # Gauss-Legendre weights (mapped to [-pi,pi]) already carry the Jacobian, so the
    # integral of fn over the domain is sum(w*fn) directly; divide by the interval length
    # to get the expectation under the uniform density 1/(2*pi).
    return sum(w * fn(v) for v, w in zip(xs, ws)) / (2 * math.pi)

def V_over(fn):
    m = E_over(fn)
    return E_over(lambda v: fn(v) ** 2) - m * m

# Sanity: E_over of a constant must return that constant.
assert abs(E_over(lambda v: 2.5) - 2.5) < 1e-9, E_over(lambda v: 2.5)
assert abs(E_over(lambda v: v * v) - math.pi ** 2 / 3) < 1e-6, E_over(lambda v: v * v)

N = len(xs)
# Ishigami is separable, so the total variance factors through 1-D moments.
E_sin = E_over(lambda v: math.sin(v))
E_sin2 = E_over(lambda v: math.sin(v) ** 2)
E_sin4 = E_over(lambda v: math.sin(v) ** 4)
E_x4 = E_over(lambda v: v ** 4)
# Y = sin(x1) + a*sin(x2)^2 + b*x3^4*sin(x1)
# E[Y]  = E[sin]*1 + a*E[sin2] + b*E[x4]*E[sin]   (independent x's)
EY = E_sin * 1 + a * E_sin2 + b * E_x4 * E_sin
# E[Y^2] uses independence to split every cross term.
EY2 = (E_over(lambda v: math.sin(v) ** 2) * 1
       + a * a * E_sin2 * E_sin2
       + b * b * E_x4 * E_sin2
       + 2 * E_sin * a * E_sin2
       + 2 * b * E_x4 * E_sin2 * 1
       + 2 * a * b * E_sin * E_sin2 * E_x4)
V = EY2 - EY * EY
# S_i = Var(E[Y | X_i]) / V
S1 = V_over(lambda x1: E_over(lambda x2: E_over(lambda x3: f(x1, x2, x3)))) / V
S2 = V_over(lambda x2: E_over(lambda x1: E_over(lambda x3: f(x1, x2, x3)))) / V
S3 = V_over(lambda x3: E_over(lambda x1: E_over(lambda x2: f(x1, x2, x3)))) / V
# ST_i = E[Var(Y | X_-i)] / V = 1 - Var(E[Y | X_-i]) / V
ST1 = 1 - V_over(lambda x2: E_over(lambda x3: E_over(lambda x1: f(x1, x2, x3)))) / V
ST2 = 1 - V_over(lambda x1: E_over(lambda x3: E_over(lambda x2: f(x1, x2, x3)))) / V
ST3 = 1 - V_over(lambda x1: E_over(lambda x2: E_over(lambda x3: f(x1, x2, x3)))) / V

print("oracle V  = %.6f" % V)
print("oracle S1 = [%.4f %.4f %.4f]" % (S1, S2, S3))
print("oracle ST = [%.4f %.4f %.4f]" % (ST1, ST2, ST3))
print("sum S1=%.4f sum ST=%.4f" % (S1 + S2 + S3, ST1 + ST2 + ST3))

# Structural invariants the sampler must reproduce
assert 0.5 < S1 < 0.62, S1
assert 0.40 < S2 < 0.50, S2
assert S3 < 0.02, S3
assert ST1 > 0.5 and ST1 > ST3 + 0.2, ST1
assert ST3 > 0.03, ST3
assert ST2 > S2 - 0.02, (ST2, S2)
print("PASS Ishigami oracle: S1=[~.56 ~.44 ~0], ST1>ST3, ST3>0 (interaction present)")
