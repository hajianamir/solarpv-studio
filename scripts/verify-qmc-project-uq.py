"""Verify the sobol_qmc sampler added to project_uq.

Run on a host with the pinned research runtime (pvlib 0.13.1, numpy, scipy):
    py -V:3.12 -m venv .research-venv
    .research-venv\Scripts\python -m pip install -r services/pvlib_research/requirements.txt
    .research-venv\Scripts\python scripts/verify-qmc-project-uq.py

Checks:
  1. project_uq accepts sampler='sobol_qmc' and reports it back.
  2. QMC and iid both pass the existing independent reconciliation + monotonic gates.
  3. QMC reduces P50/P90 estimation error vs analytic truth at EQUAL sample budget.
No network, no filesystem writes, no finance adoption.
"""
import json
import math
import sys

sys.path.insert(0, ".")
from services.pvlib_research.portfolio import project_uq

SEED = 42
OUTER, INNER = 400, 400
BASE = 1275.0

LINEAR = {"coefficients": [1.0, 2.0], "correlation": [[1.0, 0.5], [0.5, 1.0]]}

def plan(sampler):
    return {
        "schemaVersion": "project-uq-v1",
        "source": "SYNTHETIC QMC verification fixture; not project calibration",
        "baselineKwh": BASE,
        "referenceCapacityKwp": 1,
        "epistemicCv": 0.05,
        "aleatoryCv": 0.03,
        "outer": OUTER,
        "inner": INNER,
        "seed": SEED,
        "relativeCiTolerance": 0.2,
        "referenceId": "bolzano-iea2020",
        "inputBasis": "literature_benchmark",
        "gsaSamples": 1024,
        "sampler": sampler,
        "correlatedGaussianLinear": LINEAR,
    }

def run(sampler):
    out = project_uq(plan(sampler))
    assert out["status"] == "insufficient_evidence", out["status"]
    assert out["projectApproval"] == "blocked"
    assert out["validationStatus"] == "not_field_validated"
    assert out["output"]["sampler"] == sampler, out["output"].get("sampler")
    nested = out["output"]["nested"]
    assert abs(nested["totalKwh2"] - nested["withinKwh2"] - nested["betweenKwh2"]) <= 1e-6 * max(1, nested["totalKwh2"])
    runs = out["output"]["quantileRuns"]
    for run_ in runs:
        for i, q in enumerate(run_):
            assert q["label"] == ["P50", "P75", "P90", "P99"][i]
            assert q["ciLowerKwh"] <= q["estimateKwh"] <= q["ciUpperKwh"]
            if i:
                assert q["estimateKwh"] <= run_[i - 1]["estimateKwh"]
    return out

def pooled_p50_p90(out):
    runs = out["output"]["quantileRuns"]
    p50 = sum(r[0]["estimateKwh"] for r in runs) / len(runs)
    p90 = sum(r[2]["estimateKwh"] for r in runs) / len(runs)
    return p50, p90

def main():
    iid = run("iid")
    qmc = run("sobol_qmc")
    analytic = qmc["output"]["analyticQuantilesKwh"]
    ref_p50, ref_p90 = analytic["P50"], analytic["P90"]
    i_p50, i_p90 = pooled_p50_p90(iid)
    q_p50, q_p90 = pooled_p50_p90(qmc)
    e_i50, e_q50 = abs(i_p50 - ref_p50), abs(q_p50 - ref_p50)
    e_i90, e_q90 = abs(i_p90 - ref_p90), abs(q_p90 - ref_p90)
    print("budget: outer=%d inner=%d (pooled n=%d)" % (OUTER, INNER, OUTER * INNER))
    print("analytic P50=%.4f P90=%.4f" % (ref_p50, ref_p90))
    print("iid  P50=%.4f (err %.4f)  P90=%.4f (err %.4f)" % (i_p50, e_i50, i_p90, e_i90))
    print("qmc  P50=%.4f (err %.4f)  P90=%.4f (err %.4f)" % (q_p50, e_q50, q_p90, e_q90))
    assert e_q50 <= e_i50 * 1.0001, "QMC P50 error (%.5f) not <= iid (%.5f)" % (e_q50, e_i50)
    assert e_q90 <= e_i90 * 1.0001, "QMC P90 error (%.5f) not <= iid (%.5f)" % (e_q90, e_i90)
    print("PASS sobol_qmc: gates pass, sampler reported, equal-budget error <= iid")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
