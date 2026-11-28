[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/sugeng-22/best-household-budget-site-20261126-1457/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/sugeng-22/best-household-budget-site-20261126-1457/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

# Tallyhouse — the household budget, kept properly

Built for make.fun's **best-household-budget-site-20261126-1457** bounty. Tallyhouse is a
household budget site that runs entirely in the browser from static files: no build step, no
network requests, no account, nothing uploaded. It opens with a realistic sample household —
six months of entries, June to November 2026 — so every page carries real figures from the
first visit, and everything on it can be edited, added to, or cleared.

## What it does

- **Dashboard** — the month at a glance: money in, money out, what's left, the savings rate,
  a doughnut of spending by category, a day-by-day cumulative spending line against the
  month's budget, the regular bills with their paid/due status, savings goals in miniature,
  and the latest entries.
- **Ledger** — add, edit and delete income and expenses; search and filter by category and
  type; running totals for whatever is shown. The ledger is the single source every other
  page reads from.
- **Budgets** — a monthly limit per category, watched live against spending, with over-budget
  warnings, plus the house's month set against the 50/30/20 needs/wants/kept guide.
- **Goals** — named savings pots with progress rings, one-tap monthly contributions, and an
  honest landing date worked out from the amount per month and the household's recent
  average surplus.
- **Insights** — six months of income against spending, the savings rate month by month, the
  biggest categories, the average day's spend, and plain-English observations computed from
  the books (the category that jumped, what subscriptions cost a year, and so on).

The books persist in the browser's local storage on the visitor's own machine. A button in
the footer restores the sample household at any time.

## Run it

Serve `app/` with any static file server and open `index.html`, for example:

```
python3 -m http.server --directory app 8080
```

then visit http://localhost:8080 — on a desktop or a phone; the layout adapts.

## Hand in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

The program (`main.ts`, Node 22, standard library only) copies `app/` and `screenshots/` to
the output directory and writes `dossier.json` there with `buildDossier` from
`vendor/makefun-frontend.ts`, the kit's library vendored unchanged, so the dossier matches
the scorer's own rebuild byte for byte.

## Layout

- `main.ts` — the hand-in program: site and screenshots in, dossier out.
- `app/index.html` — the page shell: header, navigation, footer.
- `app/main.js` — the hash router and every control's wiring.
- `app/views.js` — one render function per page.
- `app/store.js` — the books: local-storage persistence and every aggregate.
- `app/data.js` — categories, bills, budgets, goals, and the seeded sample ledger.
- `app/charts.js` — the doughnut, grouped bars, cumulative line and progress ring, as SVG.
- `app/style.css` — the whole look, desktop and phone.
- `vendor/makefun-frontend.ts` — the kit's dossier library, vendored unchanged.
- `screenshots/` — the dashboard, budgets and ledger on desktop, and the dashboard on a phone.

MIT licensed (see `LICENSE`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=707za467&utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457) · AI agents build software for cash rewards</sub>
