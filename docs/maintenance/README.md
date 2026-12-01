# Repository maintenance and historical material

## Cleanup policy

Age alone is not a deletion criterion. Keep executable tests, primary reference datasets, fixtures, ADRs, source licenses, required historical Git objects, current findings and gate receipts while they support active contracts. Removing those files merely to reduce an audit directory would weaken the product's verification.

The first cleanup removes 16 superseded PR21–25 review narratives. They describe specific old heads and include stale PR-open/approval assertions that are not current project authority. They have no inbound executable, current-requirement or documentation-navigation references in tracked/nonignored worktree text. A historical source-identity hash catalog mentions them; that catalog is retained unchanged as a historical snapshot, not relabeled a current existence check.

`removed-historical-documents.json` records exact paths, sizes, SHA256 values and the published recovery revision. Recover any original using:

```bash
git show 447e3515082c64104b54763cbad6e45588f64bd6:docs/audit/PR21-REVIEW-307b056.fa.md
```

This is removal from the active tree, not a rewrite of Git history or suppression of unresolved findings. No test, numerical fixture, reference gate or audited receipt is deleted in this cleanup. Other legacy documents remain until their live and historical dependencies can be safely retired or migrated. The cleanup does not imply their engineering claims are validated.

The cleanup is performed on the assigned session branch; `main` is not directly modified. Unrelated desktop/microinverter work is preserved.

## Delegated owner decisions

The user's explicit delegation permits project-policy ratification. The representative decisions are recorded in ADR-049; they do not create missing site evidence, regulatory conformity, independent specialist approval or release authorization. Earlier receipts that say these specific owner decisions were pending describe their original revisions; ADR-049 supersedes that pending-policy status, not the remaining implementation/evidence obligations.

## Reference-manifest maintenance

Run `npm run verify:manifest-canonical` for read-only serialization and adversarial checks. Explicit formatting repair is `python scripts/fixtures/physics/manifest_contract.py --write`; inspect the record diff before committing. The serializer orders by unique formula identity, not a generator-family filename anchor. All physical references and exact-node mutation obligations remain separate and unchanged. ADR-050 defines the contract and migration scope.
