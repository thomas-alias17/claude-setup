# Link Routing

Use this map while triaging links found in Linear issue descriptions and comments.

| Source | Common Link/Token Pattern | First MCP Call | Follow-up Skill |
| --- | --- | --- | --- |
| Sentry | `https://*.sentry.io/issues/...` or issue IDs like `PROJECT-123` | the Sentry MCP `get_issue_details` tool | `sentry-issue-fix` |
| Figma | `https://figma.com/design/...?...node-id=...` | the Figma MCP `get_design_context` tool | `figma-ui-implementation` |
| Notion | `https://*.notion.so/...` or `https://*.notion.site/...` | the Notion MCP `notion-fetch` tool | `notion-spec-delivery` |
| Linear (cross-linked) | `https://linear.app/.../issue/...` or issue IDs like `TEAM-123` | the Linear MCP `get_issue` tool | Stay in this skill |

## Notes
- Prefer full URLs over inferred IDs when available.
- Preserve link provenance in summaries so reviewers can verify source context quickly.
- If one linked system is inaccessible, continue with available systems and call out the gap explicitly.
