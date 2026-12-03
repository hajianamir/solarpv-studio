import math
a,b=7.0,0.1
V = a*a/8 + b*math.pi**4/5 + b*b*math.pi**8/18 + 0.5
# Correct analytic Ishigami (standard a=7, b=0.1 parameterisation):
V1 = 0.5 + b*math.pi**4/5 + b*b*math.pi**8/18
V2 = a*a/8
V3 = 0.0
V13 = 2*b*b*math.pi**8/225
S1 = [V1/V, V2/V, V3/V]
ST = [(V1+V13)/V, V2/V, V13/V]
print('V=%.4f' % V)
print('analytic S1 =', [round(v,3) for v in S1])
print('analytic ST =', [round(v,3) for v in ST])
print('2M-MC S1    = [0.316, 0.445, 0.000] (from truth_mc.py)')
