---
name: figma-ui-implementation
description: Implement or refine a repository's UI from Figma designs, in any frontend stack, including linked Linear tasks and Notion requirements when present. Use when requests include a Figma file/node URL, ask for design-to-code handoff, ask to match screens/components, or ask to deliver visual updates tied to engineering tickets. MCP usage in this skill is read-only. Cost: medium (one session, no subagents).
---

## Goal
Translate Figma design intent into production-ready frontend changes with validation evidence.

## Workflow
1. Collect design context.
   - Use the Figma MCP `get_design_context` tool with `fileKey` and `nodeId`.
   - Pull variable definitions with the Figma MCP `get_variable_defs` tool when tokens are needed.
   - If component reuse is possible, query design assets before recreating structure.
2. Map to repository patterns.
   - Reuse existing component and style patterns in the project's frontend folders.
   - Keep API conventions and existing flows.
3. Implement with responsiveness and accessibility checks.
   - Match spacing, typography hierarchy, and states from design context.
   - Ensure desktop/mobile behavior is sane for touched surfaces.
   - Keep diffs minimal and scoped to requested UI behavior.
4. Validate.
   - Run targeted frontend or integration checks appropriate to touched files.
   - Confirm no obvious regressions in adjacent views/components.

## Guardrails
- Do not redesign outside requested scope unless a blocking inconsistency is discovered.
- Do not replace established repository visual language with unrelated style systems.
- Call out unresolved design ambiguities explicitly and tie them to node IDs.
- Treat Figma, Linear, and Notion calls as read-only in this workflow.

## Component Reuse (Mandatory)

Before generating raw HTML, check whether an equivalent component already exists.

Replace raw elements with project components when available, ask for clarification if uncertain.

- `button` → check available Button components
- `input`, `select`, `textarea` → existing form primitives
- headings / text → Typography components
- icons → Icon wrapper component
- card containers, modal layouts, layout wrappers → check available layout or container components

Rules:
- Never duplicate existing primitives.
- Prefer component props (e.g. `variant="primary"`) over inline style overrides.
- Do not reimplement styling that already exists inside a shared component.

## Styling Rules

- Use the project's styling system (Tailwind, CSS modules, plain CSS) and its config.
- Map spacing to the project's scale, not raw pixel values.
- Use theme tokens or CSS variables, not raw hex values.
- Avoid arbitrary values unless no scale equivalent exists.
- Prefer flex/grid + gap over margin hacks.
- Avoid inline styles.

## Repeated Pattern Extraction (Required)

If a layout block appears two or more times, extract it into a new reusable component.

Examples:
- Repeated feature cards
- Repeated list rows
- Repeated form groups
- Repeated statistic blocks

When extracting:
- Move structure and styling into a dedicated component.
- Pass dynamic content via props.
- Use slots or children only when structural flexibility is required.
- Place the new component in the appropriate folder.
- Do not duplicate identical markup multiple times in the same file.

## Layout Normalization

- Convert Figma auto-layout to `flex` or `grid`.
- Remove unnecessary wrapper divs.
- Avoid absolute positioning unless essential.
- Maintain semantic structure.

## Reference
Use `references/implementation-checklist.md` before finalizing.
