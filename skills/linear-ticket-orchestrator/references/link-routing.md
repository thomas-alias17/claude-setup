# Link Routing

Use this map while triaging links found in Linear issue descriptions and comments.

| Source | Common Link/Token Pattern | First MCP Call | Follow-up Skill |
| --- | --- | --- | --- |
| Sentry | `https://*.sentry.io/issues/...` or issue IDs like `PROJECT-123` | `mcp__sentry__get_issue_details` | `sentry-issue-fix` |
| Figma | `https://figma.com/design/...?...node-id=...` | `mcp__figma__get_design_context` | `figma-ui-implementation` |
| Notion | `https://*.notion.so/...` or `https://*.notion.site/...` | `mcp__notion__notion_fetch` | `notion-spec-delivery` |
| Linear (cross-linked) | `https://linear.app/.../issue/...` or issue IDs like `TEAM-123` | `mcp__linear__get_issue` | Stay in this skill |

## Notes
- Prefer full URLs over inferred IDs when available.
- Preserve link provenance in summaries so reviewers can verify source context quickly.
- If one linked system is inaccessible, continue with available systems and call out the gap explicitly.
