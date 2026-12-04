"""Verify the adaptive_bdf integrator for thermal_two_node (item #3).
Checks: (1) adaptive_bdf vs explicit_rk4 agree in the RK4 stability regime;
(2) adaptive_bdf accepts a step far above the tau/10 ceiling;
(3) independent energy-balance residual closes for both.
"""
import sys
from datetime import datetime, timedelta
sys.path.insert(0, ".")
from services.pvlib_research.advanced_thermal import simulate
SIGMA = 5.670374419e-8

def plan(integrator, step, durations=120.0, intervals=6):
    p = {"cellCapacityJm2K":8000,"backCapacityJm2K":12000,"couplingWm2K":30,"frontH0":8,
         "frontHWind":2,"backH0":6,"backHWind":2,"frontEmissivity":0.85,"backEmissivity":0.85,
         "windHeightM":2,"coefficientWindHeightM":2}
    radiative = 4*SIGMA*(120+273.15)**3
    tau10 = min(
        p["cellCapacityJm2K"]/(p["couplingWm2K"]+p["frontH0"]+p["frontHWind"]*20+p["frontEmissivity"]*radiative),
        p["backCapacityJm2K"]/(p["couplingWm2K"]+p["backH0"]+p["backHWind"]*20+p["backEmissivity"]*radiative))/10
    start0 = datetime(2026, 1, 1, 12, 0, 0)
    rows = []
    for i in range(intervals):
        dt_i = start0 + timedelta(seconds=i*durations)
        iso = dt_i.strftime("%Y-%m-%dT%H:%M:%SZ")
        rows.append({"start": iso, "durationS": durations, "absorbedCellWm2": 700,
                     "electricalExtractedWm2": 140, "airC": 25, "skyC": 10,
                     "groundC": 25, "windMps": 2})
    req = {"schemaVersion": "two-node-thermal-plan-v1",
           "source": "SYNTHETIC integrator-verification fixture, not measured evidence",
           "parameters": p,
           "domain": {"nodeMinC": -50, "nodeMaxC": 120, "airMinC": -20, "airMaxC": 60, "windMaxMps": 20},
           "initial": {"cellC": 25, "backC": 25},
           "intervals": rows, "stepS": step, "maxSteps": 200000,
           "integrator": integrator}
    return req, tau10

fails = []
rk_p, tau10 = plan("explicit_rk4", 1.0)
rk = simulate(rk_p)
bdf = simulate(plan("adaptive_bdf", 1.0)[0])
md = max(abs(r["cellC"]-b["cellC"]) for r, b in zip(rk["trace"], bdf["trace"]))
print("stable-regime max |RK4-BDF| cellC = %.5f" % md)
if md > 0.5: fails.append("RK4/BDF disagree: %.4f" % md)
big_step = 10.0  # schema max; still above tau/10 for this fixture
try:
    simulate(plan("explicit_rk4", big_step)[0])
    fails.append("RK4 accepted step above its tau/10 ceiling")
except ValueError as exc:
    print("RK4 rejects step %.2fs > tau/10 %.2fs" % (big_step, tau10))
big = simulate(plan("adaptive_bdf", big_step)[0])
print("adaptive_bdf accepts %.2fs (=%.1fx tau/10), final cellC=%.3f, integrator=%r" %
      (big_step, big_step/tau10, big["trace"][-1]["cellC"], big["integrator"]))
if big["integrator"] != "adaptive_bdf": fails.append("integrator field wrong")
cc = rk_p["parameters"]["cellCapacityJm2K"]
cb = rk_p["parameters"]["backCapacityJm2K"]
for res in (rk, bdf):
    pc, pb, worst = 25.0, 25.0, 0.0
    for row in res["trace"]:
        rc = cc*(row["cellC"]-pc)-row["absorbedJm2"]+row["extractedJm2"]+row["couplingJm2"]+row["convectionFrontJm2"]+row["radiationFrontJm2"]
        rb = cb*(row["backC"]-pb)-row["couplingJm2"]+row["convectionBackJm2"]+row["radiationBackJm2"]
        worst = max(worst, abs(rc), abs(rb))
        pc, pb = row["cellC"], row["backC"]
    print("  %s worst energy residual = %.2e J/m2" % (res["integrator"], worst))
    if worst > 1e-3: fails.append("%s residual %.3e" % (res["integrator"], worst))
if fails:
    print("FAIL")
    for f in fails: print(" -", f)
    raise SystemExit(1)
print("PASS adaptive_bdf: agrees with RK4 in stable regime, removes tau/10 ceiling, balance closes")
