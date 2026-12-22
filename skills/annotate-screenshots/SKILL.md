---
name: annotate-screenshots
description: Draw boxes, callout labels and connector lines on a live page, screenshot only the annotated area, and attach the images to a PR. Use whenever QA or a PR needs screenshots.
---

# Annotated screenshots

`annotate.js` (next to this file) draws boxes, callout labels and connector lines on a live page, then wraps everything drawn in one element (`role="img"`, `aria-label="annotation-frame"`), so one screenshot captures exactly the annotated area. No dependencies.

## Steps

- Set the viewport to 1400x1000 at 2x scale, then scroll the target into view.
- Run `${CLAUDE_SKILL_DIR}/annotate.js` in the page as `() => { <file contents>; return __ann([...]); }`.
- Each item: `{ el: 'css selector' | () => Element, label?, side?: 'left'|'right'|'top'|'topright'|'below', w? (label max width), dy? (move label down), color? }`.
- Callouts say in plain words what the PR adds or keeps: existing UI blue (`color: '#60a5fa'`), new UI amber (the default).
- Place labels in empty space; use `side: 'below'` when the sides are crowded.
- Screenshot only the frame:
  - Chrome DevTools MCP: `take_snapshot`, find the `annotation-frame` uid, `take_screenshot({ uid, filePath })`.
  - Playwright: `page.locator('[aria-label="annotation-frame"]').screenshot({ path })`.
- Read every screenshot back; redo any with overlapping callouts, a label hiding the UI it explains, or a line missing its target.
- Calling `__ann` again removes the previous annotations first.

## Putting them in the PR (no commit, no extra branch)

Needs gh 2.99 or newer (`gh pr create --help | grep attach`).

- Write the PR body file into the screenshot folder. Under `## Screenshots`, put each image as a caption line (10 words max) followed by `![caption](./annotated-1-refund.png)`.
- Pass every PNG as `--attach`: `gh pr create --draft --body-file ./body.md --attach ./annotated-1-refund.png --attach ./annotated-2-total.png` (`gh pr edit` for an existing PR).
- gh uploads each file to GitHub and rewrites each `./file` reference to the uploaded image URL. Check the created body afterwards.

## Example

```js
__ann([
  { el: '#refund-button', label: 'New: partial refund', side: 'right' },
  { el: '.order-total', label: 'Unchanged total', color: '#60a5fa', side: 'below' },
])
```
