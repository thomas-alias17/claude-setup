---
name: build-static-site
description: Build a simple one-page static website hosted free on Cloudflare (Worker static assets, Git-connected to GitHub), with strong on-page SEO, optional language versions under /ja/, /ko/ etc., and, for list sites (items checked against web pages), optional scheduled data updates through Claude cloud scheduled tasks. Use when the user wants to create a new small website, landing page, list or comparison site. Cost: medium (one long session, no subagents).
disable-model-invocation: true
---

Goal: a working, indexed site with the fewest possible user actions after the plan is approved. Never use the em dash character in any file or message.

## Fixed stack (do not offer alternatives)

- One page: `site/index.html` with inline CSS and JS. No framework, backend, database, web fonts, trackers or libraries, and no Cloudflare build step (in the Static HTML option, Claude runs `render.py` before committing).
- Cloudflare Worker with static assets, free plan, connected to the GitHub repo in the Cloudflare dashboard. Every push to `main` deploys `site/`.
- Own domain on Cloudflare DNS (required: canonical, hreflang and Search Console need a known host).
- If the site has data that changes (default "live" rendering; see the Static HTML option below for the alternative): `data.json` at the repo root, fetched by the page from `https://raw.githubusercontent.com/<owner>/<repo>/main/data.json` (public repo required). A data commit updates the site within about 5 minutes with no deploy. Plain `fetch(url)`, never `cache: "no-store"`.
- Scheduled data updates: Claude cloud scheduled tasks created with the `schedule` skill.

## Phase 1: Q&A

Ask with AskUserQuestion, in as few rounds as possible (up to 4 questions each). Put a recommended option first. Skip anything the user already answered.

1. What the site is for, who reads it, and the main search phrases people would type to find it.
2. Site name and domain. Is the domain already on Cloudflare DNS (yes / no, I'll move it)? No domain yet: tell the user to buy one first.
3. Languages: English only, or English plus which (ja, ko, zh, ...). The default language lives at `/`, the others at `/<code>/`.
4. Content source: static text, or a data list (what fields, how many items, where the data comes from, inclusion criteria).
5. Updates (only if data): none, a refresh run (re-check existing items), a discovery run (find new items), or both, with frequency, time zone and hour.
6. Rendering (only if data). Explain who sees what, then ask:
   - Live: the page fetches `data.json` and builds the list with JS. Google and Bing run JS and see everything. AI crawlers (GPTBot for ChatGPT, ClaudeBot, PerplexityBot) and link previews do not run JS, so they see the default language with an empty list: the site cannot be quoted in AI answers. Simplest (no script), and a data commit is live in about 5 minutes.
   - Static HTML: the list and each language are written into real HTML files, so every crawler, AI tools included, sees the full content in the right language, and each language gets correct link previews. Costs one Python script that Claude runs before each commit, and each update goes live through a Cloudflare deploy (about a minute).
   Recommend static HTML when being found or quoted by AI tools matters; otherwise live.
7. Look: tone (for example calm, playful, minimal), a main colour, and any site whose style they like.
8. GitHub: repo name, and whether Claude may run `gh repo create` (public repo, required for live rendering).
9. May Claude commit and push, or will the user do it?

## Phase 2: Plan (required)

Call EnterPlanMode. Write a short plan: file list, page layout, data fields (if any), languages, SEO items, scheduled tasks with times, and a numbered list of the user's own steps (keep it as short as possible). Call ExitPlanMode. Build nothing before approval.

## Phase 3: Build

Create the following files:

- `wrangler.jsonc`: `{"name": "<worker-name>", "compatibility_date": "<today>", "assets": {"directory": "./site"}}`
- `.gitattributes`: `* text=auto eol=lf`, which stops line-ending noise between Windows and WSL git.
- `site/index.html`, `site/favicon.png`, plus `site/_redirects` and `site/_headers` (only if the site has more than one language).
- `data.json` (if the site has data): `{"checked": "YYYY-MM-DD", "items": [...]}`, UTF-8, valid JSON. Fill it now with real items, each checked against its own page under the inclusion criteria and given `"verified": "<today>"` (if a refresh run is planned), so the site launches populated.
- `README.md`: what the site is, plus a "How it works" section with three flows: deploy (push, Cloudflare build, `site/` uploaded), visit (the browser gets the HTML from Cloudflare, the script fetches data.json from GitHub, the page renders it), data update (scheduled task commits, live within about 5 minutes).
- `CLAUDE.md`: purpose, core values (free hosting only, one request at view time, no overengineering, no secrets in a public repo), how the pieces fit, the scheduled tasks, and rules (data format, no em dash).

### Static HTML option (only if chosen in the Q&A)

Every URL is a real file with its language and the full list written into the HTML. Differences from the default:

- `render.py` (Python standard library only) reads `data.json` and `template.html` (repo root, not published) and writes `site/index.html` plus `site/<code>/index.html` per language. Each file gets its own text, title, meta description, og tags, `<html lang>`, a static self canonical, the hreflang set and the list rows. Never edit generated files by hand; run `python3 render.py` after any change to `data.json` or `template.html`.
- No `_redirects`, `_headers` or data fetch; the repo may be private. The page JS only sorts or filters the rows already in the HTML (using data attributes), and the language buttons are plain links.
- Each data update is a push that triggers a Cloudflare deploy (live in about a minute; the free plan's 3,000 build minutes a month cover daily runs).
- Scheduled runs: step 4 ends with `python3 render.py`, and step 5 commits `data.json` and `site/` together instead of only `data.json`.
- Adapt the README flows and the local test (open the generated files directly).
- Go-live check: confirm each URL's canonical `<link>` tag in its HTML instead of a `Link` header, and skip the `/ja` redirect check.

### SEO checklist (all of it, in `site/index.html` unless noted)

- `<html lang>` matches the language. The JS sets it from the path for each additional language.
- `<title>` starting with the main search phrase and what sets the site apart, ending with `| <Site name>`. Google sets no length limit and only shortens the display, so put the important words first rather than cutting them. Meta description: a plain factual sentence with the phrase.
- Open Graph tags (for link previews only; Google ignores them): `og:type`, `og:url`, `og:title`, `og:description`, in the default language. Preview tools do not run JS, so do not swap them per language.
- `<link rel="icon" href="/favicon.png">`: a square PNG of at least 192×192 (Google needs square, at least 8×8, recommends more than 48×48). Draw it with a browser canvas or Python's standard library. Keep the URL stable.
- Static, crawlable text in the HTML (not built by JS): the H1, a tagline, and a short "About" paragraph that uses the search phrases naturally. The HTML holds the default language only; other languages' text lives in the JS, which replaces it on `/<code>/`, so each URL renders exactly one language.
- Semantic structure: one `<h1>`, a `<main>` element, and real `<a href>` links.
- Accessibility (it feeds the Lighthouse scores): text contrast of at least 4.5:1, an `aria-label` on every control without visible text, and no `aria-label` on elements that already have visible text.
- Speed: no external fonts or scripts, inline CSS, and one data request.
- Theme: every colour is a CSS variable, defined once for light and once for dark. Follow the system setting (`prefers-color-scheme`) by default, plus a light/dark toggle button that saves the choice in `localStorage` and sets `data-theme` on `<html>`. Use the system font stack only. Check contrast in both modes.
- Languages (only if there is more than one):
  - Head: `<link rel="alternate" hreflang="<code>" href="https://<host>/<path>">` for every language, including the page's own. Use full `https://` URLs. Add `hreflang="x-default"` pointing to `/`.
  - The language comes from `location.pathname` only, with no stored preference and no browser-language redirect. The JS swaps `document.title`, the meta description and the visible text.
  - The language buttons navigate to the other URL (`location.href = "/ja/"`) rather than switching text in place.
  - `site/_redirects`, with one pair of lines per extra language: `/ja /ja/ 301` and `/ja/ / 200`.
  - `site/_headers`, with a self canonical for each URL. Add no static canonical tag in the HTML, because one file serves every URL:
    ```
    /
      Link: <https://<host>/>; rel="canonical"

    /ja/
      Link: <https://<host>/ja/>; rel="canonical"
    ```
- Single language: put a static `<link rel="canonical" href="https://<host>/">` in the HTML, and add no `_headers` or `_redirects`.

Test locally: run `python3 -m http.server` from the repo root, open `/site/index.html` with the fetch URL temporarily set to `/data.json`, fix any console errors, then restore the raw GitHub URL. If the chrome-devtools tools are available, run Lighthouse on the local page in light and dark mode: SEO must reach 100, and fix any accessibility item below 100 unless the user wants it kept.

## Phase 4: Go live (user steps, grouped into one message)

Do what you can with the CLI first (if allowed): `git init -b main` (if needed), commit all files, then `gh repo create <name> --public --source . --push`. Otherwise give the user a commit message under 8 words and the exact commands. Then give only these steps, as exact clicks:

1. Cloudflare dashboard > Workers & Pages > Create application > GitHub > pick the repo. The Worker name must equal `name` in `wrangler.jsonc`, or the build fails. Leave Build command empty; Deploy command stays at its default `npx wrangler deploy`; branch `main`. Save and Deploy.
2. If the domain is not on Cloudflare yet: add the site on the free plan and change the nameservers at the registrar.
3. Delete any existing `www` CNAME record (a CNAME blocks a Custom Domain). Then open the Worker. On the Overview tab, in the "Domains" box, click "+" next to "Custom domains" (the "Domains" tab also works) and enter `www.<domain>`. Cloudflare creates the DNS record.
4. Redirect the bare domain to `www`: in the domain's DNS, add an `A` record for `@` pointing to `192.0.2.0`, proxied. Then open the domain's Rules page, click "Templates" and pick "Redirect from root to WWW", or create a Redirect Rule by hand. Either way the rule should be: request URL `https://<domain>/*`, target URL `https://www.<domain>/${1}`, status 301, with "Preserve query string" on. Then go to SSL/TLS > Edge Certificates, scroll to "Always Use HTTPS" and turn it on. Certificates are issued automatically. Keep existing TXT records.
5. Search Console (https://search.google.com/search-console): add a Domain property. If Cloudflare appears in the provider list, click Start verification. Otherwise add the TXT record yourself (name `@`, value from Search Console). Never delete that TXT record later: Google rechecks it. Then run URL Inspection on each language URL and click "Request indexing".

Dashboards change. Unless you are 100% sure of a label or screen, ask the user for a screenshot of what they see and guide from it; never guess a click path. The user reports back once, when all steps are done (or when stuck). Then verify everything yourself with `curl -sI` (200, the right content type, the redirects, and each language URL's own canonical `Link` header). If the chrome-devtools tools are available, open each `/<code>/` on the live site and confirm the title, meta description, `<html lang>` and visible text are in that language. Don't ask the user to check.

Final check, about a week later (tell the user once): in URL Inspection on each language URL, open "View crawled page" > HTML and confirm that the JS-rendered content appears in that language, and that "Google-selected canonical" is the inspected URL itself.

## Phase 5: Scheduled tasks (only if the site has data)

Write each prompt to `routine-<name>.txt` in the repo, then commit and push it (if allowed; otherwise give the user the commands). Create the task with the `schedule` skill, using only this as its prompt: `Unattended run: no user will answer, never ask questions. Open routine-<name>.txt at the repo root and follow it exactly.` Editing the file and pushing to `main` then changes the task; nothing to keep in sync. The task must be able to reach the data sources over the network and push to `main` of the repo; check what the `schedule` skill can set, and give the user anything it cannot set as a step. Then run each task once, confirm its commit lands on `main`, and run `git pull`.

Prompt format, in this order. Replace every `<...>` with concrete values from the plan; the saved prompt contains no `<...>` placeholder and no "e.g.":

```
<One-line title of the run>.

IMPORTANT: this is an unattended run. No user will read or answer anything until it ends: never ask a question, never wait for confirmation, and decide yourself using the rules below. If an item cannot be processed, skip it and report it in the summary. The run ends the moment you end your turn, and anything still running in the background is killed. Never run commands in the background, never wait for monitors or notifications, and never end your turn until the final step is pushed or has failed.

1. Load data.json. Sort items by "verified" ascending (null first). Work through that order until <N> items have been read successfully or <2N> have been attempted, whichever comes first. Do not touch any other item.
2. Fetch in the foreground, one URL at a time with plain curl (20 s timeout, 2 s pause), at most 10 per shell command. On 429 or timeout retry once at the end; on 403 try WebFetch once.
3. <Exactly what to check and fix per item, and when to delete an item.> Set a read item's "verified" to today (<time zone>). An item you could not read keeps its old "verified" date.
4. Set "checked" to today. Validate: JSON parses; every item has all fields; no em dash anywhere; enum fields use only allowed values. If a check fails, fix it and validate again. If it still fails, run "git checkout -- data.json", skip step 5, and report it in the summary.
5. If no item was read successfully, run "git checkout -- data.json", do not commit, and go to the summary. Otherwise commit only data.json with the message "<Run name> YYYY-MM-DD: N verified, N changed, N removed", then run "git pull --rebase origin main" and "git push origin HEAD:main" (no other branch, no pull request). If the push is rejected, repeat both commands once. If the rebase conflicts, run "git rebase --abort", do not push, and report it.

Finish with a short summary: items checked, changed (item + field + old -> new), removed (with reason), unreadable.

SHARED RULES (all runs)

Repo: this repository. data.json is the only data file. Format: <format>. The live site <url> loads it on every visit, so a commit to main is a publish. Keep the JSON valid, UTF-8, with the same indentation and key order as the existing file.

Fields:
- <field>: <meaning, allowed values, null rule>.

Inclusion criteria: <what an item must meet>.

Writing rules: never use the em dash character; <language rules>; no contact details.

Fetching rules: plain requests only (curl, and the single WebFetch try from step 2). Never spoof headers, rotate user agents, or get around a 403, 429, captcha or robot check. If a page cannot be read, leave that item unchanged and list it under Unreadable.
```

For a discovery run, keep steps 2 and 4 and change the rest. Step 1: "Load data.json. Search <sources> for at most <N> candidates whose URL is not already in data.json." Step 3: "Check each candidate against its own page and the inclusion criteria. Add those that pass, with "verified" set to today (<time zone>)." In step 5, the condition is "If no item was added" and the commit message is "<Run name> YYYY-MM-DD: N added". The summary line is "Finish with a short summary: items added, candidates rejected (with reason), unreadable."

Copy SHARED RULES identically into every routine file. Keep each run's batch small and fixed, so it stays cheap and finishes.

## Done

Report the live URL, the scheduled tasks and their times, and anything the user still has to do. Keep it to a few lines.
