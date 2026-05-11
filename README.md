# NANC Terminal

Form 4 insider-trading conviction tracker. PEP stack: Postgres (Supabase) +
Edge Functions + Plain HTML / vanilla JS. No build, no bundler.

## Run locally

```
cd insider-alpha
python3 -m http.server 8000
open http://localhost:8000
```

## Easter egg

Type `$HIRE` into the search bar. Type `RESET` to return.

## Database

Paste `schema.sql` into the Supabase SQL editor and run.

## Files

- `index.html` — UI shell, Tailwind via CDN, `<template>` row definitions
- `app.js` — mock data, render functions, search + easter egg
- `styles.css` — small overrides (scrollbar, flash animations)
- `schema.sql` — Supabase DDL + indexes + RLS + 10 seed rows

## Wire up live data

`loadTrades()` in `app.js` is the single seam. Replace its body with a
`fetch()` against the Supabase REST endpoint or an Edge Function. No
other call site needs to change.
