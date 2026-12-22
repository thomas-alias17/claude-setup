# Debugging

- Work the evidence until there is a concrete cause and a fix. Never hand back "I don't know" plus a checklist.
- Measure the request against known limits (WAF, ALB, payload sizes) before inventing new endpoints.
- Prefer the smallest change that matches existing patterns.
- For issues in systems outside the repo (AWS, GitHub Actions, third-party APIs), check the docs for the known cause and recommended fix before patching.
