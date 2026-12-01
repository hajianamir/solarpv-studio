# ADR-054 — Make the declared hermetic audit actually hermetic

Date: 2026-11-03. Status: implemented software-test boundary repair; no production relaxation.

## Observed defect and constraints

Diagnostic CI run 46704935539 at c7f143d exposes Node24's `test:remediation` abort in Group2: an uncontrolled `getComprehensiveSiteData` query reaches `UnsupportedSoilTextureError` with 20/60/20 texture and 1.45 g/cm³ density. Earlier locally passing commands ran in a different network environment; denial/transport fallback is not equivalent to interpreting a returned provider payload. The annotations establish the exception, call path and texture/density, not the exact original upstream response body. Do not claim a provider outage or a universal Node24 defect from this observation. An earlier Windows core failure did not recur in c7f143d; its cause remains unestablished.

The comprehensive script describes itself as hermetic, but Group2 performed uncontrolled network acquisition before the later offline checks. Its provenance/assembly assertions did not require live weather or live soil. Production typed rejection and ADR-049's atomic availability policy must remain intact.

## Decision and acceptance

- Run the declared software suite offline by default with a counting external-fetch denial guard. Assert no unexpected external fetch attempts.
- For Group2 only, exercise the actual soil fetch/parser and gateway assembly with a complete explicitly synthetic supported profile, while climate/hazard/name providers supply explicitly analytical fixtures. Temporarily enable remote acquisition so the mock path must execute; assert one soil acquisition, null design strength and design ineligibility.
- Preserve an explicit missing-profile `{}` typed-rejection witness. Keep all original Group5 unsupported vectors, the exact 23.3% depth-weighting witness, separate supported clones and all 78 maintained assertions unchanged. The new strict assertions supplement that count.
- Restore provider methods, fetch and process flags. Do not reclassify unqualified soil as safe, add retry bypasses, loosen evidence parsing or silently call the network from an offline test.

## Verification and limits

Actual Node22 and Node24.23.0 executions pass the repaired suite. Lint passes with the existing 93 warnings. Existing direct/real-HTTP gateway suites separately cover unsupported evidence, bounded negative caching, breaker separation, transport fallback and abort. Final remote rerun is required and must be reported separately. These tests are implementation/provenance checks, not live provider, soil, weather or physical validation.

The already-existing CI diagnostic wrapper now covers Linux remediation and Windows core steps, preserving original exit codes and bounded annotations. It does not skip or retry failed commands and is not itself a root-cause repair.

Rollback: revert only this test-boundary change after supplying an equally explicit hermetic fixture contract. Do not restore uncontrolled network dependence as a source of successful software acceptance. No numerical production or reference-gate change is part of this decision.
