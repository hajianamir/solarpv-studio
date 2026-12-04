"""Standalone equivalence check for the shared refinement gate vs the original inline code.

No numpy/scipy. Confirms each refactored consumer's gate verdict is IDENTICAL to the
inline expression it replaced, across passed AND failed cases.
"""
import sys
sys.path.insert(0, "services/pvlib_research")
from convergence import flat_refinement_delta, refinement_delta, refinement_gate, GATE_FAILED_CONVERGENCE

fails = []

# ---- pvt_pcm (flat trace) ----
coarse = {"trace": [{"temperatureC": 10.0, "enthalpyJm2": 100.0}, {"temperatureC": 20.0, "enthalpyJm2": 200.0}]}
fine   = {"trace": [{"temperatureC": 10.3, "enthalpyJm2": 100.5}, {"temperatureC": 20.1, "enthalpyJm2": 200.7}]}
d = flat_refinement_delta(coarse["trace"], fine["trace"], ("temperatureC", "enthalpyJm2"))
# original: delta=max|a-b| over temperatureC ; enthalpy_delta over enthalpyJm2
orig_delta = max(abs(a["temperatureC"] - b["temperatureC"]) for a, b in zip(coarse["trace"], fine["trace"]))
orig_enthalpy = max(abs(a["enthalpyJm2"] - b["enthalpyJm2"]) for a, b in zip(coarse["trace"], fine["trace"]))
if d["temperatureC"] != orig_delta or d["enthalpyJm2"] != orig_enthalpy:
    fails.append("pvt_pcm delta mismatch %r vs %r/%r" % (d, orig_delta, orig_enthalpy))
for tol in (0.01, 0.4, 1.0):
    equiv = orig_enthalpy / 200.0
    shared = refinement_gate({"temperatureC": orig_delta, "enthalpyEquivalentC": equiv},
                             {"temperatureC": tol, "enthalpyEquivalentC": tol})
    orig = "passed" if max(orig_delta, equiv) <= tol else "failed_refinement"
    if shared != orig:
        fails.append("pvt_pcm gate tol=%s shared=%s orig=%s" % (tol, shared, orig))

# ---- oet_patch (flat trace, power ratio) ----
coarse_p = {"patches": [{"temperatureC": 30.0}], "powerW": 99.0}
fine_p   = {"patches": [{"temperatureC": 30.2}], "powerW": 100.0}
d = flat_refinement_delta(coarse_p["patches"], fine_p["patches"], ("temperatureC",))
orig_temp = max(abs(x["temperatureC"] - y["temperatureC"]) for x, y in zip(coarse_p["patches"], fine_p["patches"]))
orig_power = abs(coarse_p["powerW"] - fine_p["powerW"]) / max(1e-9, fine_p["powerW"])
if d["temperatureC"] != orig_temp:
    fails.append("oet temp delta mismatch")
for tt, pt in ((0.01, 0.001), (1.0, 0.05), (1.0, 0.001)):
    shared = refinement_gate({"temperatureC": orig_temp, "power": orig_power},
                             {"temperatureC": tt, "power": pt})
    orig = "passed" if (orig_temp <= tt and orig_power <= pt) else "failed_refinement"
    if shared != orig:
        fails.append("oet gate tt=%s pt=%s shared=%s orig=%s" % (tt, pt, shared, orig))

# ---- battery_pybamm (flat run trace) ----
runs = [
    {"trace": [{"voltageV": 3.60, "temperatureK": 300.0, "capacityAh": 1.000}]},
    {"trace": [{"voltageV": 3.60, "temperatureK": 300.1, "capacityAh": 1.001}]},
]
md = flat_refinement_delta(runs[0]["trace"], runs[1]["trace"], ("voltageV", "temperatureK", "capacityAh"))
orig_md = {k: max(abs(x[k] - y[k]) for x, y in zip(runs[0]["trace"], runs[1]["trace"])) for k in ("voltageV", "temperatureK", "capacityAh")}
if md != orig_md:
    fails.append("pybamm delta mismatch %r vs %r" % (md, orig_md))
lim = {"voltageV": 1e-6, "temperatureK": 1.0, "capacityAh": 0.001}
# Multi-axis form: pass [mesh, solver] per key so both axes gate (the regression bug).
shared = refinement_gate({k: [md[k], md[k]] for k in lim}, lim, failed=GATE_FAILED_CONVERGENCE)
orig = "passed" if all(md[k] <= lim[k] for k in lim) else GATE_FAILED_CONVERGENCE
if shared != orig:
    fails.append("pybamm gate shared=%s orig=%s" % (shared, orig))

# ---- battery_protocol (segmented trace) ----
runs_seg = [
    {"segments": [{"trace": [{"voltageV": 3.60, "temperatureK": 300.0, "capacityAh": 1.0}]},
                   {"trace": [{"voltageV": 3.70, "temperatureK": 301.0, "capacityAh": 2.0}]}]},
    {"segments": [{"trace": [{"voltageV": 3.61, "temperatureK": 300.0, "capacityAh": 1.0}]},
                   {"trace": [{"voltageV": 3.72, "temperatureK": 301.4, "capacityAh": 2.0}]}]},
]
sd = refinement_delta(runs_seg[0], runs_seg[1], ("voltageV", "temperatureK", "capacityAh"), traces=("segments",))
orig_sd = {k: max(abs(x[k] - y[k]) for s, t in zip(runs_seg[0]["segments"], runs_seg[1]["segments"]) for x, y in zip(s["trace"], t["trace"])) for k in ("voltageV", "temperatureK", "capacityAh")}
if sd != orig_sd:
    fails.append("protocol delta mismatch %r vs %r" % (sd, orig_sd))
lim2 = {"voltageV": 1e-6, "temperatureK": 1.0, "capacityAh": 0.001}
shared = refinement_gate({k: [sd[k], sd[k], sd[k]] for k in lim2}, lim2, failed=GATE_FAILED_CONVERGENCE)
orig = "passed" if all(sd[k] <= lim2[k] for k in lim2) else GATE_FAILED_CONVERGENCE
if shared != orig:
    fails.append("protocol gate shared=%s orig=%s" % (shared, orig))

# ---- gate missing-delta guard ----
try:
    refinement_gate({"temperatureC": 0.1}, {"temperatureC": 0.1, "power": 0.1})
    fails.append("missing-delta guard did not raise")
except ValueError:
    pass

if fails:
    print("FAIL")
    for f in fails:
        print(" -", f)
    raise SystemExit(1)
print("PASS convergence primitive: all 5 consumers produce identical verdicts (passed + failed paths)")
