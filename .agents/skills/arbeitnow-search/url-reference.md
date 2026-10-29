# Arbeitnow URL Reference

Arbeitnow's free public job board API and its job pages, used by this skill. No key,
no authentication. Docs: <https://www.arbeitnow.com/blog/job-board-api>.

> Personal, non-commercial use (Arbeitnow terms: "personal, non-commercial transitory
> viewing"; API: "please do not abuse", link back appreciated, access revocable).
> `robots.txt` permits `/api/` and `/jobs/` on every host below (checked 2026-10-29).

## Board hosts

| Host | Site code | Notes |
|------|-----------|-------|
| `www.arbeitnow.com` | `de` | Germany; serves the EU feed, which mixes every site below |
| `www.arbeitnow.de` | `de` | robots.txt reachable; not seen in feed URLs |
| `www.arbeitnow.co.uk` | `uk` | Serves its own UK-only feed |
| `www.arbeitnow.fr` | `fr` | |
| `www.arbeitnow.nl` | `nl` | |
| `www.arbeitnow.ch` | `ch` | |

`ARBEITNOW_HOST`, `SITE_BY_HOST` and `DETAIL_HOSTS` in `cli/src/helpers.ts` hold the same list.
`.at`, `.es`, `.it` and `.ie` did not answer.

## Feed

```
GET https://www.arbeitnow.com/api/job-board-api?page=<n>        # EU: all sites, ~300/page
GET https://www.arbeitnow.co.uk/api/job-board-api?page=<n>      # UK only, 100/page
```

| Param | Meaning |
|-------|---------|
| `page` | 1-indexed page |
| `visa_sponsorship` | `true` keeps only ads offering visa sponsorship (verified: changes the result set) |

`remote=` and `search=` are **ignored** by the server (verified 2026-10-29: same result
set as no parameter). Ordered by `created_at`, newest first; a week is ~20 EU pages or
~10 UK pages, and the EU feed ran out before page 60. Rate limit header:
`x-ratelimit-limit: 50`.

### Response

```json
{
  "data": [
    {
      "slug": "senior-software-engineer-nodejs-typescript-london-468247",
      "company_name": "Seccl",
      "title": "Senior software engineer (Node.js/TypeScript)",
      "description": "<p>Full ad HTML…</p>",
      "remote": false,
      "url": "https://www.arbeitnow.co.uk/jobs/companies/seccl/senior-software-engineer-nodejs-typescript-london-468247",
      "tags": ["Engineering"],
      "job_types": [],
      "location": "London",
      "created_at": 1793246121
    }
  ],
  "links": { "first": "…?page=1", "last": null, "prev": null, "next": "…?page=2" },
  "meta": { "current_page": 1, "per_page": 300, "terms": "This is a free public API for jobs, please do not abuse. …" }
}
```

- `created_at` is Unix seconds.
- `description` is the full ad as HTML (median ~6 KB).
- `location` is free text, often a city, sometimes a `;`-separated list or "Remote - UK".
- The EU feed's `url`s point at all national hosts (100 `.com`, 50 each `.co.uk`/`.fr`/`.ch`/`.nl` on one sampled page).

## Detail

```
GET https://<host>/jobs/companies/<company>/<slug>
GET https://<host>/view/<slug>          → 301 to the job page on the listing site; 410 Gone elsewhere
```

The page embeds one `application/ld+json` block holding a list with a schema.org
`JobPosting`: `title`, `description` (HTML), `identifier`, `datePosted`, `validThrough`,
`employmentType`, `hiringOrganization.name`, `directApply`,
`jobLocation.address.{addressLocality,addressRegion,addressCountry}`. The CLI reads only
that block; no page markup is parsed.
