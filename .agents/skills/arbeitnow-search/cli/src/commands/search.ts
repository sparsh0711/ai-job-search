import {
  cleanText,
  feedUrl,
  getJson,
  siteOf,
  sleep,
  stripInvisible,
  toResult,
  writeError,
  type FeedJob,
  type FeedPage,
  type JobResult,
  type Market,
} from "../helpers.js"

export interface SearchOpts {
  market: Market
  query?: string
  titleOnly: boolean
  location?: string
  // National site codes (SITE_CODES); empty means all.
  sites: string[]
  remote: boolean
  visa: boolean
  jobage: number
  maxPages: number
  page: number
  limit: number
  withDescription: boolean
  format: "json" | "table" | "plain"
  // Pause between feed pages. Tests set 0.
  pageDelayMs?: number
  now?: number
}

/** Lowercased query terms; every one must match. */
export function queryTerms(query: string | undefined): string[] {
  return (query ?? "").toLowerCase().split(/\s+/).filter(Boolean)
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/**
 * A whole-word matcher for one term: "java" must not match "javascript".
 * The boundary is any non-alphanumeric character, so terms carrying symbols
 * (c++, c#, .net) still match as written.
 */
export function termMatcher(term: string): RegExp {
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegex(term)}($|[^\\p{L}\\p{N}])`, "iu")
}

/** Comma-separated location alternatives, lowercased; any one may match. */
export function locationAlternatives(location: string | undefined): string[] {
  return (location ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean)
}

interface Scored {
  job: FeedJob
  titleHits: number
}

/** Score a job against the filters, or null when it fails one. */
export function score(job: FeedJob, opts: Pick<SearchOpts, "query" | "titleOnly" | "location" | "sites" | "remote">): Scored | null {
  if (opts.remote && job.remote !== true) return null
  if (opts.sites.length && !opts.sites.includes(siteOf(job.url) ?? "")) return null
  const places = locationAlternatives(opts.location)
  if (places.length) {
    const loc = cleanText(job.location).toLowerCase()
    if (!places.some((p) => loc.includes(p))) return null
  }
  const terms = queryTerms(opts.query)
  if (!terms.length) return { job, titleHits: 0 }
  const head = `${cleanText(job.title)} ${(job.tags ?? []).join(" ")}`
  const full = opts.titleOnly ? head : `${head} ${cleanText(job.company_name)} ${cleanText(job.description)}`
  const matchers = terms.map(termMatcher)
  if (!matchers.every((m) => m.test(full))) return null
  return { job, titleHits: matchers.filter((m) => m.test(head)).length }
}

export interface ScanResult {
  matches: FeedJob[]
  scanned: number
  pagesFetched: number
  oldestDate: string | null
  truncated: boolean
}

/**
 * Page through the newest-first feed until the posting-age cutoff, the end of
 * the feed, or maxPages. `truncated` means maxPages stopped the scan while
 * jobs inside the cutoff were still coming, so the result is incomplete.
 */
export async function scan(opts: SearchOpts): Promise<ScanResult> {
  const now = opts.now ?? Date.now()
  const cutoff = Math.floor(now / 1000) - opts.jobage * 86400
  const seen = new Set<string>()
  const scored: Scored[] = []
  let scanned = 0
  let pagesFetched = 0
  let oldest: number | null = null
  let finished = false

  for (let page = 1; page <= opts.maxPages; page++) {
    if (page > 1 && opts.pageDelayMs) await sleep(opts.pageDelayMs)
    const body = await getJson<FeedPage>(feedUrl(opts.market, page, opts.visa))
    pagesFetched++
    const jobs = body?.data ?? []
    if (!jobs.length) {
      finished = true
      break
    }
    for (const job of jobs) {
      if (!job?.slug || seen.has(job.slug)) continue
      seen.add(job.slug)
      const created = typeof job.created_at === "number" ? job.created_at : null
      if (created !== null) oldest = oldest === null ? created : Math.min(oldest, created)
      if (created !== null && created < cutoff) continue
      scanned++
      const s = score(job, opts)
      if (s) scored.push(s)
    }
    // The feed is ordered by created_at, newest first: once a page reaches
    // past the cutoff, later pages hold only older jobs.
    if ((oldest !== null && oldest < cutoff) || !body?.links?.next) {
      finished = true
      break
    }
  }

  scored.sort((a, b) => b.titleHits - a.titleHits || (b.job.created_at ?? 0) - (a.job.created_at ?? 0))
  return {
    matches: scored.map((s) => s.job),
    scanned,
    pagesFetched,
    oldestDate: oldest === null ? null : new Date(oldest * 1000).toISOString().slice(0, 10),
    truncated: !finished,
  }
}

function renderTable(rows: JobResult[]): string {
  if (rows.length === 0) return "No results."
  // The ID column is sized to the longest slug and never cut: a truncated slug
  // cannot be passed to `detail`.
  const idWidth = Math.max(2, ...rows.map((r) => r.id.length))
  const line = (cells: Array<[string, number]>) => cells.map(([c, w]) => c.slice(0, w).padEnd(w)).join("  ")
  const header = line([["TITLE", 40], ["COMPANY", 22], ["LOCATION", 26], ["DATE", 10], ["ID", idWidth]])
  const body = rows.map((r) =>
    line([[r.title, 40], [r.company ?? "—", 22], [r.location ?? "—", 26], [r.date ?? "—", 10], [r.id, idWidth]]),
  )
  return [header, "-".repeat(header.length), ...body].join("\n")
}

function renderPlain(rows: JobResult[]): string {
  if (rows.length === 0) return "No results."
  return rows
    .map((r) =>
      [
        r.title,
        `  ${r.company ?? "—"} · ${r.location ?? "—"} · ${r.date ?? "—"}${r.remote ? " · remote" : ""}`,
        `  id: ${r.id}`,
        `  ${r.url ?? "(no url)"}`,
      ].join("\n"),
    )
    .join("\n\n")
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  try {
    const result = await scan(opts)
    const start = (opts.page - 1) * opts.limit
    const rows = stripInvisible(
      result.matches.slice(start, start + opts.limit).map((job) => toResult(job, opts.market, opts)),
    )

    if (opts.format === "table") {
      process.stdout.write(renderTable(rows) + "\n")
    } else if (opts.format === "plain") {
      process.stdout.write(renderPlain(rows) + "\n")
    } else {
      const meta = {
        count: rows.length,
        page: opts.page,
        total: result.matches.length,
        market: opts.market,
        scanned: result.scanned,
        pages_fetched: result.pagesFetched,
        oldest_date_scanned: result.oldestDate,
        truncated: result.truncated,
      }
      process.stdout.write(JSON.stringify({ meta, results: rows }, null, 2) + "\n")
    }
    // After stdout, so a diagnostic never interleaves with the JSON; the exit
    // code stays 0 because the results are real, just not exhaustive.
    if (result.truncated) {
      process.stderr.write(
        JSON.stringify({
          warning: `--max-pages ${opts.maxPages} stopped the scan at ${result.oldestDate ?? "?"}, inside the --jobage ${opts.jobage} window; raise --max-pages or lower --jobage for complete results`,
          code: "SCAN_TRUNCATED",
        }) + "\n",
      )
    }
    return 0
  } catch (e) {
    writeError(e instanceof Error ? e.message : String(e), "SEARCH_FAILED")
    return 1
  }
}
