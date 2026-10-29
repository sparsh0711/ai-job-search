# arbeitnow-cli

CLI for searching jobs on **Arbeitnow's free public job board API** — Europe (Germany,
France, the Netherlands, Switzerland) and the UK.

**Data source**: `https://www.arbeitnow.com/api/job-board-api` (EU feed),
`https://www.arbeitnow.co.uk/api/job-board-api` (UK feed), and each job page's JSON-LD.
**Authentication**: None required.
**Dependencies**: None (plain `bun` + `fetch`). `bun install` is optional and only pulls dev type defs.

> **Personal, non-commercial use** (Arbeitnow's terms). The API asks callers not to abuse
> it: `search` pages through a feed, so keep `--jobage` and `--max-pages` modest.

## Installation

```bash
cd .agents/skills/arbeitnow-search/cli
bun install   # optional — only installs TypeScript dev types
```

## Commands

| Command | Description |
|---------|-------------|
| `search` | Page through a feed and filter it locally |
| `detail` | Read one job's full posting by slug or URL |

`search` accepts `--format json|table|plain` (default `json`); `detail` accepts `--format json|plain`.
All errors are written to **stderr** as `{ "error": "...", "code": "..." }` with exit code `1`.

## Quick examples

```bash
bun run src/cli.ts search -m uk -q "software engineer" --format table
bun run src/cli.ts search -q "data analyst" --title-only -l "Berlin,München" --format table
bun run src/cli.ts search -q "engineer" --visa --site nl,de --jobage 3 --format table
bun run src/cli.ts detail senior-software-engineer-nodejs-typescript-london-468247 --format plain
```

See `../SKILL.md` for the full flag reference and `../url-reference.md` for the API notes.

## Search flags

| Flag | Alias | Description |
|------|-------|-------------|
| `--market` | `-m` | `eu` (default, every national site) or `uk` (UK site only). |
| `--query` | `-q` | Keywords; every word must match as a whole word. |
| `--title-only` | | Match `--query` against title and tags only. |
| `--location` | `-l` | Location text; comma-separated alternatives. |
| `--site` | | National sites: `de`, `uk`, `fr`, `nl`, `ch`. |
| `--remote` | | Remote jobs only. |
| `--visa` | | Visa-sponsoring jobs only (server-side). |
| `--jobage` | | Posted within N days (default 7). |
| `--max-pages` | | Feed pages to scan, 1-60 (default 25). |
| `--description` | | Include full descriptions. |
| `--page` | | 1-indexed page of the matches. |
| `--limit` | `-n` | Matches per page, 1-100 (default 25). |
| `--format` | | `json` \| `table` \| `plain`. |

## Tests

```bash
bun run test        # offline tests plus a small live smoke test (about 4 requests)
bun run typecheck
```
