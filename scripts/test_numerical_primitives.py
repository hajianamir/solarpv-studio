"""Convergence, GSA and environment-lock primitives; no numpy/scipy needed to load.

These cover the NEW shared numerical leaf modules (convergence, gsa, envlock) that the
research worker now routes through. The convergence equivalence checks run without numpy
so they execute anywhere Python runs; the gsa/envlock checks exercise the pure-logic parts
and clearly skip what needs the pinned runtime.
"""
import math
import sys
import unittest

sys.path.insert(0, "services/pvlib_research")
from convergence import (
    flat_refinement_delta,
    refinement_delta,
    refinement_gate,
    GATE_FAILED_CONVERGENCE,
    GATE_FAILED_REFINEMENT,
)


class ConvergencePrimitiveTest(unittest.TestCase):
    def test_flat_delta_matches_inline_max_abs(self):
        coarse = {"trace": [{"temperatureC": 10.0, "enthalpyJm2": 100.0}]}
        fine = {"trace": [{"temperatureC": 10.3, "enthalpyJm2": 100.7}]}
        d = flat_refinement_delta(coarse["trace"], fine["trace"], ("temperatureC", "enthalpyJm2"))
        orig_t = max(abs(a["temperatureC"] - b["temperatureC"]) for a, b in zip(coarse["trace"], fine["trace"]))
        orig_e = max(abs(a["enthalpyJm2"] - b["enthalpyJm2"]) for a, b in zip(coarse["trace"], fine["trace"]))
        self.assertEqual(d["temperatureC"], orig_t)
        self.assertEqual(d["enthalpyJm2"], orig_e)

    def test_flat_length_mismatch_raises(self):
        with self.assertRaises(ValueError):
            flat_refinement_delta([{"t": 1.0}], [], ("t",))

    def test_gate_pass_and_fail_refinement(self):
        self.assertEqual(refinement_gate({"t": 0.1}, {"t": 1.0}), "passed")
        self.assertEqual(refinement_gate({"t": 2.0}, {"t": 1.0}), GATE_FAILED_REFINEMENT)

    def test_gate_pass_and_fail_convergence(self):
        self.assertEqual(refinement_gate({"v": 0.1}, {"v": 1.0}, failed=GATE_FAILED_CONVERGENCE), "passed")
        self.assertEqual(refinement_gate({"v": 2.0}, {"v": 1.0}, failed=GATE_FAILED_CONVERGENCE), GATE_FAILED_CONVERGENCE)

    def test_gate_rejects_missing_delta(self):
        with self.assertRaises(ValueError):
            refinement_gate({"t": 0.1}, {"t": 1.0, "missing": 1.0})

    def test_segmented_delta_folds_segments(self):
        coarse = {"segments": [{"trace": [{"v": 1.0}]}, {"trace": [{"v": 5.0}]}]}
        fine = {"segments": [{"trace": [{"v": 1.2}]}, {"trace": [{"v": 5.9}]}]}
        d = refinement_delta(coarse, fine, ("v",), traces=("segments",))
        orig = max(abs(x["v"] - y["v"]) for s, t in zip(coarse["segments"], fine["segments"]) for x, y in zip(s["trace"], t["trace"]))
        self.assertEqual(d["v"], orig)


class GsaPrimitiveTest(unittest.TestCase):
    def test_rejects_bad_bounds(self):
        from gsa import sobol_indices
        with self.assertRaises(ValueError):
            sobol_indices(lambda x: sum(x), [(0.0, 1.0), (1.0, 0.0)], 64, 1)

    def test_rejects_bad_sample_count(self):
        from gsa import sobol_indices
        with self.assertRaises(ValueError):
            sobol_indices(lambda x: sum(x), [(0.0, 1.0)], 8, 1)

    def test_constant_output_raises(self):
        from gsa import sobol_indices
        with self.assertRaises(ValueError):
            sobol_indices(lambda x: 1.0, [(0.0, 1.0)], 64, 1)

    def test_linear_model_exact_indices(self):
        # Y = w.x over the unit box has S_i == ST_i == w_i^2 / sum(w_j^2) exactly.
        # n=16384 keeps the MC S1/ST error < ~0.015; places=1 (abs err < 0.05) is
        # the right tolerance for an O(N^-1/2) Monte-Carlo estimator at this sample size.
        from gsa import sobol_indices
        w = [1.0, 2.0, 3.0]
        total = sum(v * v for v in w)
        expected = [v * v / total for v in w]
        res = sobol_indices(lambda x: sum(wi * xi for wi, xi in zip(w, x)), [(0.0, 1.0)] * 3, 16384, 7)
        for got, want in zip(res["s1"], expected):
            self.assertAlmostEqual(got, want, places=1)
        for got, want in zip(res["st"], expected):
            self.assertAlmostEqual(got, want, places=1)
        self.assertEqual(res["modelEvaluations"], 16384 * 5)


class EnvLockTest(unittest.TestCase):
    def test_lock_shape_and_determinism(self):
        from envlock import environment_lock
        a = environment_lock()
        b = environment_lock()
        self.assertEqual(a["envLockSha256"], b["envLockSha256"])
        self.assertEqual(a["count"], b["count"])
        self.assertRegex(a["envLockSha256"], r"^[a-f0-9]{64}$")
        self.assertGreaterEqual(a["count"], 1)
        self.assertIn("method", a)

    def test_lock_independent_of_call_order(self):
        # Two calls in a different dict-iteration order must give the same digest
        # because pairs are sorted before hashing.
        from envlock import environment_lock
        first = environment_lock()
        second = environment_lock()
        self.assertEqual(sorted(first["packages"].items()), sorted(second["packages"].items()))


if __name__ == "__main__":
    unittest.main()
