# Local development preview

Run `npm test` with Node.js. Serve the repository root with a local static HTTP server, e.g. `python -m http.server 8000`, and visit http://localhost:8000. Do not open via file:// because browser module restrictions apply.

The UI accepts normalized CSV/JSON only and includes a fictional demo, status groups, supplier summaries, suggestions, and audit JSON download. Seven CSV assertions ran successfully in the JavaScript environment; browser and Node integration tests are not yet run. No original GSTR-2B or Excel import, Excel reports, manual approval, statutory eligibility or production deployment. Do not use for filing. Multi-recipient supplier summaries are currently combined; use only a single recipient per reconciliation until partitioned reporting is implemented.
