---
name: arbeitnow-search
version: 1.0.0
description: >
  Use this skill to search live job listings on Arbeitnow, a free job board for
  Europe and the UK (national sites for Germany, the UK, France, the Netherlands
  and Switzerland), or to read one of its postings in full. Free, no API key.
  Can keep only jobs that offer visa sponsorship - useful when relocating. Covers
  all sectors but leans to tech and English-speaking companies. Trigger phrases:
  find a job, job search, jobs in Europe, jobs in Germany, jobs in London,
  Berlin, Munich, Amsterdam, Paris, Zurich, visa sponsorship jobs, relocation
  jobs, English-speaking jobs in Germany; Stellenangebote, Jobsuche, Jobs mit
  Visa-Sponsoring (German); offres d'emploi (French); vacatures (Dutch).
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/arbeitnow-search/cli/src/cli.ts *)
---

# Arbeitnow Search Skill

Search live job listings from **[Arbeitnow](https://www.arbeitnow.com)** through its
free public job board API. No authentication, no API key, and **zero runtime
dependencies** — it runs with just `bun`.

Arbeitnow aggregates postings from applicant tracking systems (Greenhouse,
SmartRecruiters, Join.com, Teamtailor, Recruitee, Comeet) onto national sites: Germany
(`arbeitnow.com`), the UK (`arbeitnow.co.uk`), France, the Netherlands and Switzerland.
About a quarter of the German site's ads are written in German.

## Terms

Arbeitnow's terms license "personal, non-commercial transitory viewing", and every API
response says: "This is a free public API for jobs, please do not abuse." `robots.txt`
permits the API and job pages on every national site (checked 2026-10-29). Personal job
search only; keep volume low.

## How search works

The API has **no keyword or location search** — it is a newest-first feed of every job,
100-300 per page, with one server-side filter (visa sponsorship). `search` pages through
the feed back to `--jobage` days and filters locally, so:

- A week of the EU feed is ~20 pages and the UK feed ~10; a search costs one request per page.
- `--max-pages` (default 25) caps that. If it stops the scan before `--jobage` is reached, `meta.truncated` is `true` and a `SCAN_TRUNCATED` warning goes to stderr.
- `--query` words must all appear as whole words in the title, tags, company or description. A broad word ("data", "manager") matches many descriptions; add `--title-only` for precision. Results whose title or tags match rank first.

## Commands

### Search job listings

```bash
bun run .agents/skills/arbeitnow-search/cli/src/cli.ts search [flags]
```

Key flags:
- `--market <eu|uk>` / `-m` — which feed. `eu` (default) mixes every national site, the UK's included; `uk` is the UK site alone and reaches further back per request.
- `--query <text>` / `-q <text>` — keywords; every word must match. Recommended.
- `--title-only` — match `--query` against title and tags only.
- `--location <text>` / `-l <text>` — location text, comma-separated alternatives matched as substrings: `"Berlin,München,Munich"`. Locations are mostly cities, so name cities rather than countries.
- `--site <codes>` — keep jobs listed on these national sites: `de`, `uk`, `fr`, `nl`, `ch` (comma-separated). The nearest thing to a country filter.
- `--remote` — remote jobs only.
- `--visa` — only jobs Arbeitnow lists as offering **visa sponsorship** (server-side filter).
- `--jobage <days>` — posted within N days. Default `7`.
- `--max-pages <n>` — feed pages to scan, 1-60. Default `25`.
- `--description` — include each job's full description (large; leave off for discovery).
- `--page <n>`, `--limit <n>` / `-n` — page through the matches; `--limit` 1-100, default `25`.
- `--format json|table|plain` — default `json`.

### Fetch full job detail

```bash
bun run .agents/skills/arbeitnow-search/cli/src/cli.ts detail <slug|url> [--format json|plain]
```

Pass the `id` (slug) from `search` or the job's Arbeitnow URL. Reads the job page's
schema.org `JobPosting` data: title, company, location, country, posting date,
listed-until date, employment type and the full description. A bare slug is tried on each
national site in turn (only the listing site answers), so a URL is one request and a slug
up to five.

## Usage examples

```bash
# Software engineer roles in the UK, last 7 days
bun run .agents/skills/arbeitnow-search/cli/src/cli.ts search -m uk -q "software engineer" --format table

# Data analyst roles in Berlin or Munich, titles only
bun run .agents/skills/arbeitnow-search/cli/src/cli.ts search -q "data analyst" --title-only -l "Berlin,München,Munich" --format table

# Jobs offering visa sponsorship on the Dutch and German sites, last 3 days
bun run .agents/skills/arbeitnow-search/cli/src/cli.ts search -q "engineer" --visa --site nl,de --jobage 3 --format table

# Remote product roles anywhere in the feed
bun run .agents/skills/arbeitnow-search/cli/src/cli.ts search -q "product manager" --remote --format table

# Full details for one job
bun run .agents/skills/arbeitnow-search/cli/src/cli.ts detail senior-software-engineer-nodejs-typescript-london-468247 --format plain
```

## Output formats

| Format | Best for |
|--------|----------|
| `json` | Default — programmatic use, passing `id`s to `detail` |
| `table` | Quick human-readable scanning |
| `plain` | Reading a single job's full detail (`detail` command) |

JSON search results carry the contract fields (`id`, `title`, `company`, `location`,
`date`, `url`, missing values `null`) plus `market`, `site`, `remote`, `tags`,
`job_types`, `visa_sponsorship` (`true` only on a `--visa` search, otherwise `null` =
unknown) and `description` (`null` unless `--description`). `meta` reports `total`
matches, `scanned` jobs, `pages_fetched`, `oldest_date_scanned` and `truncated`.

All errors are written to **stderr** as `{ "error": "...", "code": "..." }` and the process
exits with code `1`. Codes: `BAD_ARG`, `UNKNOWN_FLAG`, `SEARCH_FAILED`, `NO_ID`, `BAD_ID`,
`NOT_FOUND`, `PARSE_FAILED`, `DETAIL_FAILED`, `BAD_CMD`.

## Notes

- **Not covered:** India. Use `linkedin-search` or `freehire-search` there.
- **Feed `date`** is when Arbeitnow last listed the job; `detail`'s `date` is the employer's `datePosted`, which can be older.
- **`site`** is the national site a job is listed on — usually, not always, its country.
- The API allows about 50 requests a minute; the CLI pauses 250 ms between feed pages and backs off on 429/5xx.
- `detail` refuses URLs on other hosts (an employer's apply link is not an Arbeitnow page) and any redirect that leaves Arbeitnow.
