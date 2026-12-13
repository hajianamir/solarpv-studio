# External acceptance handoff — verified boundaries and required inputs

Date2026-11-03. This is a work request/evidence register,NOT completed external approval. Same author/local agent execution is not independent acceptance. No numerical/safety/adoption flag is changed.

## 1. Normative standards: lawful access and applicability

Primary publisher page reviewed: https://webstore.iec.ch/en/publication/110893 . It identifies IEC62548-1:2023+AMD1:2025CSV,edition1.1,published2025-12-15. This is the catalog's displayed publication metadata, not evidence of project applicability or an adopted local edition. The lawful public VDEpreview was inspected for scope/table-of-contents/normative-reference structure: https://assets.vde-verlag.de/iec-normen/preview-pdf/info_iec62548-1%7Bed1.1%7Den.pdf . A preview is not the full licensed publication;no protective factors,clause compliance or adopted jurisdiction is inferred from headings.

Applicability worklist for a qualified reviewer (headings confirmed in public preview,technical provisions NOT fully reviewed):
- Shared voltage/MPPT/current owner `src/engine/core/electricalSizingContract.ts`:review array topology,operating-temperature assumptions,backfeed/reverse-current handling and equipment-specific ratings against the authorized full text and inverter/module documents.
- Cable/protection/earthing/lightning screens:review applicable IEC60364series and array design provisions,installation environment,ampacity/protective coordination,insulation/earth faults and required nonsoftware inspections. Array design does not automatically cover storage/load distribution.
- `src/studies/fieldEvidenceReview.ts`:review actual measurement/calibration/QC procedures and evidence against applicable IEC61724-1monitoring and IEC62446documentation/commissioning obligations. The app explicitly never authenticates certificates or grants field_validatedstatus.
- Mounting/structure,grid-interconnection and national electrical/tariff obligations need project jurisdiction/equipment/site inputs. Do not infer that the user's approximate location determines the project's code jurisdiction.

**Needed from owner:** authorized copies/access for the relevant standards/editions and permission to use them for this project;project country/jurisdiction,installation class,modes and equipment dossier;qualified engineer/authority tasked with applicability and clause-by-clause assessment. Do not upload material contrary to its license. No paid acquisition,license circumvention or full text redistribution was performed. Current state: **OPEN—full licensed normative assessment not completed**.

## 2. Matched reference-tool execution

**Executed here:** official compiled SAM Simulation Core303via NREL-PySAM7.1.0;three8760hourcases,exactly matched V5electrical boundary including externally supplied SSCtemperature,night/part-load/clipping. V8and native app thermal-model results separately reported. See `reference-resolution-evidence/sam-ssc-comparison.json`. This is NOT an executed SAM desktop project,not whole-V8equivalence,and not PVsyst/PV*SOLvalidation.

**PVsyst platform/licensing research:** vendor setup documentation specifies supported Windows platforms,requires installation on the actual host and states that PVsystCLIinside Docker is not allowed/supported: https://www.pvsyst.com/help-cli/setup/index.html . Vendor licensing page documents a60day/250calltrial before an active license is required: https://www.pvsyst.com/help-cli/licensing/index.html . This sandbox is Linux;no Windows installation or accepted license/trial is available. A Wine/container approximation would not establish the vendor-supported runtime and is not used. No cracked/repackaged download is acceptable.

**Needed from authorized tool operator:** named product/version/build/license basis,original project file and all equipment/weather inputs with rights,precise settings/model choices,unrounded hourly/subhourly outputs plus loss-chain and warning reports. Preserve input/output file SHA256,command/version/return code,timezone and interval conventions;include native execution logs. For SAM desktop,export its PySAMJSONas documented by the vendor: https://nrel-pysam.readthedocs.io/en/main/inputs-from-sam.html . For PVsyst/PV*SOL,provide native project and time-series export. Compare models and loss boundaries before deciding numerical tolerances;no preapproved arbitrary annual-percent acceptance threshold.

Current state: **PARTIAL—compiled SSCelectrical comparison executed;licensed native commercial projects remain OPEN**.

## 3. Measured field candidate: acquired,not qualified

Acquired immutable pvanalyticsv0.2.2commit028b31afadcb8bc8f4b7d6962a743a1a902fd6b7SERFWest(system51)andRSFII(system1283)example files,source examples and MITlicense,all byte/hash verified. Vendor/research source examples identify the files as15min PVDAQmeasurements,not synthetic generation. Source/license/data manifests are under `docs/reference-data/field-pilot/`.

Each CSVcontains480rows spanning five January2022days. The CSVs lack explicit timezone/interval-label convention;the acquired package supplies no original calibration certificates,time synchronization audit,equipment/configuration dossier or independently approved held-out acceptance criteria. Module-sensor temperature cannot silently become measured cell temperature. No numerical accuracy scores are produced using guessed sensor/time/equipment mappings. Five days do not establish annual or seasonal behavior. Source rights review does not authenticate third-party measurement accuracy.

**Needed from data owner:** authoritative timestamps/timezone/interval meaning,unaltered raw data/quality flags and exclusion rules,sensor calibration uncertainty/applicability,site/meter-boundary diagram,equipment/model parameters and changes,outage/curtailment/mismatch/soiling records,representative training/holdout coverage and authorized usage rights. Freeze an agreed model/configuration and acceptance plan BEFORE scoring the holdout;retain excluded/missing data counts. No automatic research/finance adoption or tuning to test data.

Current state: **CANDIDATE_ACQUIRED_NOT_ADMISSIBLE_FOR_FIELD_ACCEPTANCE**,machine checklist in `reference-resolution-evidence/field-pilot-admissibility.json`.

## 4. Independent execution and acceptance

The independent reviewer must be a genuinely separate qualified person/organization,not this agent under a new label. They need the source/working-tree patch and hashes,exact lockfiles,raw artifacts,all attempted failures and corrected reruns,commands/environment and an immutable comparison protocol. Require a signed/otherwise authenticated report stating revision/artifact identity,independence,method,scope,observed discrepancies,decision and residual limitations. A caller-filled `reviewedBy`field or SHA256alone is not identity/signature/independence verification.

For F19annual-worker acceptance,the independent operator must execute the actual annual worker and archive bound results using the declared protocol;author reruns do not meet the requirement. Exact-head remote CI was not run by this local campaign.

**Platform scope update (2026-12-12):** Obtain [Chromium results on Windows and Linux](../../.github/workflows/operating-platforms.yml) for the candidate revision. The standalone container check remains a separate obligation.

**Needed from owner:** appoint the independent reviewer/operator and provide their execution/decision artifact. Current state: **OPEN—not self-approvable**.

## Stop rule

Do not merge/release,claim code/standards conformity or promote field/model validation based solely on these local results. Software/runtime gaps can be closed by actual runs;external rights,metrology,applicability and independent judgment cannot be fabricated by a patch. Safe independent testing and acquisition may continue while these acceptance claims remain blocked.
