# Development release status

Core domestic reconciliation, special-document reconciliation, XLSX/JSON import, grouped amendment headers, effective domestic and ISD amendment matching, explicit same-recipient import value amendment history, IMS snapshot review, and workbook reporting are implemented. Unknown or GSTIN-changing import amendments are held for review, not automatically applied. IMS snapshots link records but cannot authorize ITC or update the GST portal.

Confirmed verification at commit 24e28dad73ed8a37f48c92736b8e2030820f3f18: 150 assertions, 2 Chromium browser tests, 0 known vulnerabilities in installed npm dependency tree (GitHub Actions run 49010305532). ZIP preflight is defense-in-depth. Upstream prebuilt browser asset remains outside the installed dependency audit's exact coverage.

Additional compatibility checks against pinned public India Compliance v3/v4 test fixtures are configured; no upstream source code or fixture bytes are incorporated. These are public test samples, not independently authenticated taxpayer exports. Official format references: https://tutorial.gst.gov.in/userguide/returns/Manual_gstr2b.htm ; https://tutorial.gst.gov.in/userguide/returns/FAQ_gstr2b.htm ; https://tutorial.gst.gov.in/userguide/returns/FAQ_IMS_Dashboard.htm .

Release blockers: authorised genuine exports covering relevant periods and edge cases; verify raw IMS Excel/JSON variants and more complex headers; independent browser bundle dependency/security audit and reproducible dependency lock; statutory review, real-workload validation and deployment. No filing-ready certification or V1.0 approval.
