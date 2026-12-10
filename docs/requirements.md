# Product foundation — development only

Commercial-grade quality for actual personal and professional use; monetisation is not required.

## Findings from reference code
- [Rekvia engine](https://github.com/Tamil-Venthan/Rekvia/blob/main/rekvia/core/engine.py) pairs duplicate keys by sequence and compares total tax; [utils](https://github.com/Tamil-Venthan/Rekvia/blob/main/rekvia/core/utils.py) strips punctuation and converts invalid amounts to zero. Avoid these defaults.
- [SYJ matcher](https://github.com/SHalimoosavi/SYJ-GST-Reconciliation/blob/main/core/matcher.py) overwrites duplicate dictionary keys if used independently; [duplicate detection](https://github.com/SHalimoosavi/SYJ-GST-Reconciliation/blob/main/core/duplicates.py) groups duplicates separately. Keep grouped records and explicit exceptions.
- Both references are MIT licensed; retain notices if upstream source is incorporated. Initial design is independently authored.

## Requirements
1. Local browser processing without financial-data uploads, tracking or persistence by default.
2. Raw GST portal Excel/JSON and purchase register Excel/CSV adapters; explicit mapping, sheet/row lineage and unsupported-record warnings.
3. Explicit recipient context, supplier GSTIN, document type, FY and invoice identity. Preserve punctuation and leading zeros. Quarantine ambiguous duplicates, require explicit line aggregation.
4. Compare taxable amount and each tax head (IGST, CGST, SGST/UTGST, cess) in integer paise. Invalid data must not silently become zero. Configurable tolerance.
5. Suggested matches require review. Separate matching status from portal ITC status and actual legal eligibility. Handle credit/debit notes, amendments, imports, ISD, RCM, IMS and timing differences explicitly.
6. Excel working papers must preserve source references, reconciliation totals, reviewer decisions and exception counts. Prevent spreadsheet formula injection.
7. Synthetic demonstration; never commit real client data.
8. Release gates: actual portal format fixtures, statutory review, regression and large-file tests, browser privacy and workbook verification.

## Architecture
Independent JavaScript/TypeScript engine, isolated import/export adapters, browser UI, deterministic tests; GitHub Pages deployment intended.

## Initial milestone
Normalized domestic document matching only. Raw adapters, amendment chains, import/ISD, cross-period, UI and export are not yet implemented. Do not treat this milestone as beta or use for ITC claims.
