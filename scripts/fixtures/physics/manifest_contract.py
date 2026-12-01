"""Canonical serialization for the shared reference manifest, not physics logic.

Contract: UTF-8, literal Unicode, recursively sorted object keys, fixtures sorted
by unique formulaId, two-space indentation, finite JSON values and one LF.
No writer-specific ordering or filename anchor. Reference records are preserved.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


def canonical_manifest_text(data: dict[str, Any]) -> str:
    if not isinstance(data, dict) or type(data.get('schemaVersion')) is not int or data['schemaVersion'] != 1:
        raise ValueError('Reference manifest requires schemaVersion=1')
    fixtures = data.get('fixtures')
    if not isinstance(fixtures, list):
        raise ValueError('Reference manifest requires a fixtures array')
    identities: set[str] = set()
    for record in fixtures:
        if not isinstance(record, dict):
            raise ValueError('Each reference record must be an object')
        identity = record.get('formulaId')
        if not isinstance(identity, str) or not identity:
            raise ValueError('Each reference record requires a nonempty formulaId')
        if identity in identities:
            raise ValueError(f'Duplicate reference formulaId: {identity}')
        identities.add(identity)
    normalized = {**data, 'fixtures': sorted(fixtures, key=lambda record: record['formulaId'])}
    return json.dumps(normalized, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False) + '\n'


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Read-only canonical verification (default)')
    parser.add_argument('--write', action='store_true', help='Explicitly rewrite canonical serialization only')
    parser.add_argument('--path', type=Path, default=Path(__file__).resolve().parents[3] / 'scripts/physics-reference-evidence.json')
    args = parser.parse_args()
    if args.check and args.write:
        parser.error('--check and --write are mutually exclusive')
    raw = args.path.read_bytes()
    text = canonical_manifest_text(json.loads(raw.decode('utf-8')))
    if args.write:
        args.path.write_bytes(text.encode('utf-8'))
    elif raw != text.encode('utf-8'):
        raise SystemExit('Reference manifest is not canonical; run manifest_contract.py --write and review the diff')
    print('PASS reference manifest canonical serialization, unique identities and finite JSON')


if __name__ == '__main__':
    main()
