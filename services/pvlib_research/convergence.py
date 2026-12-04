"""Shared coarse/fine refinement gate. Numerical evidence, not field validation.

Several research kernels independently compare a coarse and a fine discretisation of the
same model and publish a `numericalGate` verdict. This module extracts the two things they
all do identically so the rule cannot drift between them:

  * refinement_delta  - the max absolute pointwise difference between paired traces.
  * refinement_gate   - compare a {label: delta} mapping against {label: limit} and emit the
                        documented verdict string.

It deliberately does NOT standardise the emitted JSON keys or the gate-string vocabulary:
callers keep their existing keys (tests tamper against them) and their existing verdicts
('failed_convergence' for the PyBaMM family, 'failed_refinement' for the ODE/PCM family).
Adding a shared helper must be behaviour-preserving or it is a wrong change.
"""


GATE_PASSED = "passed"
GATE_FAILED_CONVERGENCE = "failed_convergence"
GATE_FAILED_REFINEMENT = "failed_refinement"


def refinement_delta(coarse, fine, keys, traces=("trace",)):
    """Max absolute difference of `keys` between paired coarse/fine traces.

    `traces` is the list of sub-records that each hold a `trace` list; pass more than
    one to fold several segment lists into a single worst-case delta (battery_protocol).
    Each caller must already have validated that coarse/fine have equal length.
    Returns {key: max abs difference} as plain floats.
    """
    def worst(key):
        return max(
            abs(float(x[key]) - float(y[key]))
            for name in traces
            for s, t in zip(coarse[name], fine[name])
            for x, y in zip(s["trace"], t["trace"])
        )

    return {k: float(worst(k)) for k in keys}


def flat_refinement_delta(coarse_trace, fine_trace, keys):
    """Max absolute difference of `keys` between two flat trace lists.

    The ODE/PCM/optics kernels keep a single `trace` list rather than a list of
    segments, so they compare the rows directly. Callers must have validated that
    coarse and fine traces are equal length; both are derived from the same record
    grid, so a length mismatch is a programming error, not a data condition.
    """
    if len(coarse_trace) != len(fine_trace):
        raise ValueError("Refinement traces must be equal length")
    return {k: float(max(abs(float(x[k]) - float(y[k])) for x, y in zip(coarse_trace, fine_trace))) for k in keys}


def refinement_gate(deltas, limits, failed=GATE_FAILED_REFINEMENT):
    """'passed' when every delta is within its limit, else the caller's failed string.

    `deltas` maps {label: value} OR {label: [v1, v2, ...]} where each value in the list is
    one refinement axis (e.g. mesh AND solver tolerance). Every label in `limits` must
    appear in `deltas`. CRITICAL: passing a LIST keeps both axes; merging two dicts with
    {**a, **b} would silently DROP one axis (the solver dict overwrites the mesh dict for
    the same key), which made the battery gate wrongly report 'passed' past tolerance.
    """
    missing = [k for k in limits if k not in deltas]
    if missing:
        raise ValueError("Refinement gate missing deltas: " + ",".join(missing))
    ok = True
    for k in limits:
        v = deltas[k]
        values = v if isinstance(v, (list, tuple)) else [v]
        if not all(x <= limits[k] for x in values):
            ok = False
    return GATE_PASSED if ok else failed
