"""Software serialization contracts, not numerical/physical acceptance."""
import copy
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from scripts.fixtures.physics.manifest_contract import canonical_manifest_text


class ManifestContractTests(unittest.TestCase):
    def setUp(self):
        self.records = [
            {'formulaId': 'z#owner#2', 'fixtureFile': 'arbitrary-ledger.json', 'referenceTitle': '§ شواهد'},
            {'fixtureFile': 'renamed-convergence.json', 'formulaId': 'a#owner#1'},
        ]
        self.manifest = {'schemaVersion': 1, 'fixtures': self.records, 'metadata': {'z': 2, 'a': 1}}

    def test_order_is_identity_based_without_writer_anchors(self):
        before = copy.deepcopy(self.manifest)
        actual = canonical_manifest_text(self.manifest)
        self.assertEqual(self.manifest, before)
        self.assertEqual(json.loads(actual)['fixtures'], list(reversed(self.records)))
        self.assertEqual(canonical_manifest_text(json.loads(actual)), actual)
        self.assertIn('§ شواهد', actual)
        self.assertTrue(actual.endswith('\n') and not actual.endswith('\n\n'))
        reverse_keys = {key: self.manifest[key] for key in reversed(self.manifest)}
        self.assertEqual(canonical_manifest_text(reverse_keys), actual)
        reverse_records = copy.deepcopy(self.manifest)
        reverse_records['fixtures'].reverse()
        self.assertEqual(canonical_manifest_text(reverse_records), actual)

    def test_rejects_duplicate_and_invalid_records(self):
        for bad in [None, {}, {'schemaVersion': True, 'fixtures': []}, {'schemaVersion': 2, 'fixtures': []}, {'schemaVersion': 1, 'fixtures': {}},
                    {'schemaVersion': 1, 'fixtures': [None]}, {'schemaVersion': 1, 'fixtures': [{}]},
                    {'schemaVersion': 1, 'fixtures': [self.records[0], self.records[0]]}]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                canonical_manifest_text(bad)

    def test_rejects_nonfinite_metadata_without_erasing_records(self):
        for value in [float('nan'), float('inf'), -float('inf')]:
            manifest = copy.deepcopy(self.manifest)
            manifest['metadata']['bad'] = value
            with self.assertRaises(ValueError):
                canonical_manifest_text(manifest)

    def test_cli_is_read_only_and_rejects_byte_drift(self):
        script = Path(__file__).resolve().parent / 'fixtures/physics/manifest_contract.py'
        with tempfile.TemporaryDirectory(prefix='manifest-contract-') as directory:
            path = Path(directory) / 'fixture.json'
            drift = json.dumps(self.manifest).encode('utf-8')
            path.write_bytes(drift)
            failed = subprocess.run([sys.executable, str(script), '--check', '--path', str(path)], capture_output=True)
            self.assertNotEqual(failed.returncode, 0)
            self.assertEqual(path.read_bytes(), drift)
            written = subprocess.run([sys.executable, str(script), '--write', '--path', str(path)], capture_output=True)
            self.assertEqual(written.returncode, 0, written.stderr)
            checked = subprocess.run([sys.executable, str(script), '--check', '--path', str(path)], capture_output=True)
            self.assertEqual(checked.returncode, 0, checked.stderr)
            canonical = path.read_bytes()
            path.write_bytes(canonical.replace(b'\n', b'\r\n'))
            failed = subprocess.run([sys.executable, str(script), '--check', '--path', str(path)], capture_output=True)
            self.assertNotEqual(failed.returncode, 0)


if __name__ == '__main__':
    unittest.main()
