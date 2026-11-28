# Public measured-data candidates — NOT qualified field acceptance

These are unmodified small public PVDAQ example datasets and explanatory source files from `pvlib/pvanalytics` release `v0.2.2`, commit `028b31afadcb8bc8f4b7d6962a743a1a902fd6b7`. `manifest.json` records immutable URLs, Git blob identities and SHA256. Upstream MIT license is retained in `LICENSE.txt`; this is not an independent warranty of third-party data rights or sensor accuracy. The explanatory `.py` files are preserved source documentation, not scripts this repository invokes.

- `serf-west-15min.csv`: upstream module-temperature example identifies SERF West, PVDAQ system51,15-minute averaged measurements.
- `rsf-ii.csv`: upstream performance-ratio example identifies RSF II, PVDAQ system1283,15-minute data;its illustrative array rating is not a replacement for the equipment dossier.

Each file has480rows spanning five days in January2022. Naive CSV timestamps do NOT establish timezone or interval-end/midpoint semantics. Module/backsheet measurements do NOT establish cell temperature. No calibration certificates,time-synchronization verification or independently approved acceptance protocol are present here. Do not treat negative/nocturnal raw readings as clean zeros or silently remove data to improve a metric.

These files are NOT application defaults,automatic weather/model/financial inputs,annual-yield evidence or a completed field-validation campaign. No model-accuracy statistics are scored using guessed alignment/equipment assumptions. See `docs/audit/external-acceptance-handoff.md` and `docs/audit/reference-resolution-evidence/field-pilot-admissibility.json` for required evidence before acceptance.

Acquisition (GitHub only): `python scripts/acquire-field-pilot.py --fetch`. Offline integrity/admissibility recheck: `python scripts/acquire-field-pilot.py`. The pinned public sources are copied,never regenerated from application outputs.
