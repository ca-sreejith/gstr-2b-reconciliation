# Three-pass matching and accountant review design

## References
- [ICAI AI use-case 183](https://ai.icai.org/usecases_details.php?id=183) and [152](https://ai.icai.org/usecases_details.php?id=152): multi-stage matching examples. Search excerpts confirm tolerance and pattern matching; these are examples, not mandatory ICAI standards. Our exact/tolerance/fuzzy separation is independently specified.
- [Aerele reconciler](https://github.com/aerele/reconciler): reviewed upload and matching methods, including amount-head comparisons, probable matches and manual unlinking. Avoid first-candidate selection and digit-only substring matching. Confirm licence before any code reuse.
- [India Compliance](https://github.com/resilient-tech/india-compliance): GPL-3.0; reviewed inward supply, reconciliation and GSTR-2B handling for conceptual understanding only. No GPL code incorporated. Account for amendments imported out of sequence, changed recipient GSTIN, cross-period history, RCM, ISD and import records.
- Rekvia and SYJ are MIT references as recorded in requirements.md. Retain upstream notices if code is reused.

## Matching pipeline
Preflight: validate recipient and supplier identity, document type, invoice FY, dates, amounts and provenance. Quarantine ambiguous duplicates, invalid data and unsupported document classes.
1. Exact: unique one-to-one composite identity, exact dates and all available amount heads; automatically reconcile only when all required fields agree.
2. Tolerance: same supplier, recipient, document type and FY with exact document identity and explicit configurable date and component-wise amount tolerances. Keep differences visible. Date deviations require review by default; rounding-only matches may be accepted under an explicitly chosen policy.
3. Fuzzy: generate candidates only within safe identity partitions; compare invoice-number similarity, date proximity and each amount head. Never confirm fuzzy matches automatically. Reject ambiguous candidate ties and prohibit reuse of matched records. Keep reasons and audit trail.
Unresolved exact identity with amount differences remains a mismatch, not eligible for reassignment to a different invoice.

## Accounting judgement
Separate reconciliation status from portal ITC availability and statutory eligibility. Provide GSTIN-wise follow-up lists, books-only and 2B-only reports, tax-head differences, RCM review, amendment chain review, credit/debit notes, timing differences and potential ITC exposure. Do not label 2B tax as automatically claimable. Show positive potential exposure and credits separately, prevent double counting and retain source rows. Supplier emails are drafts, never automatically dispatched.

## Release checks
Test uniqueness, input conservation, order invariance, duplicate quarantine, tolerance boundaries, missing heads, conflicting tax structures, invoice punctuation, leading zeroes, negative notes, amendment chronology and cross-period data. Validate against official portal fixtures and current statutory rules before release.
