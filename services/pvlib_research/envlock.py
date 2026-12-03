"""Environment lock: hash the INSTALLED transitive dependency graph.

codeSha256 covers first-party service sources and requirementsSha256 covers the top-level
pinned requirements file, but NEITHER covers the resolved transitive dependency graph. A
silent transitive upgrade (e.g. openpyxl, et_xmlfile, sympy, certifi, numpy build) can
change numerics while both hashes stay byte-identical. This closes that hole for the
research worker.

The lock is derived from the INSTALLED distribution metadata (importlib.metadata), so it
reflects what actually executed, not what was requested. It is a reproducibility digest,
NOT a security scan, NOT an SBOM file, and NOT evidence of numerical correctness.
"""
import hashlib
from importlib.metadata import distributions


def environment_lock():
    """{name: version} for every installed distribution, plus a sorted-pairs digest.

    Deterministic for a given environment: names are lower-cased and the pairs are
    sorted, so install order and case cannot change the digest.
    """
    seen = {}
    for dist in distributions():
        name = dist.metadata.get("Name") or dist.name
        if not name:
            continue
        seen[name.lower().strip()] = (dist.version or "").strip()
    pairs = sorted((n, v) for n, v in seen.items() if n and v)
    payload = "".join(f"{n}=={v}\n" for n, v in pairs).encode("utf-8")
    return {
        "count": len(pairs),
        "packages": {n: v for n, v in pairs},
        "envLockSha256": hashlib.sha256(payload).hexdigest(),
        "method": "importlib.metadata installed-distribution name==version pairs, lower-cased and sorted",
    }
