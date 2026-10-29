// Data source: Arbeitnow's free public job board API (JSON) for Europe and the
// UK, plus the JSON-LD JobPosting block on each job page for `detail`. No key,
// no authentication. The API takes no search parameters beyond visa
// sponsorship: it is a newest-first feed, so `search` pages through it and
// filters client-side.
//
// Personal, non-commercial use: Arbeitnow's terms license "personal,
// non-commercial transitory viewing", and the API's own response asks "please
// do not abuse". Keep volume low.

// The two feeds. The EU feed mixes every national site's jobs (UK included);
// the UK feed carries only the UK site's, and reaches further back.
export const MARKETS = { eu: "www.arbeitnow.com", uk: "www.arbeitnow.co.uk" } as const
export type Market = keyof typeof MARKETS

// The board hosts this portal serves. /apply and the posting-fetcher map a
// posting URL to this skill by reading host literals in cli/src. The EU feed's
// job URLs point at all of these (seen 2026-10-29); each national site's
// robots.txt permits /jobs/.
export const ARBEITNOW_HOST = /(^|\.)arbeitnow\.(?:com|de|co\.uk|fr|nl|ch)$/i

// National site code by host: usually, not always, the job's country.
export const SITE_BY_HOST: Record<string, string> = {
  "www.arbeitnow.com": "de",
  "www.arbeitnow.de": "de",
  "www.arbeitnow.co.uk": "uk",
  "www.arbeitnow.fr": "fr",
  "www.arbeitnow.nl": "nl",
  "www.arbeitnow.ch": "ch",
}
export const SITE_CODES = ["de", "uk", "fr", "nl", "ch"]

// Where `detail <slug>` looks, in order: /view/<slug> answers only on the site
// that lists the job (the others say 410 Gone).
export const DETAIL_HOSTS = ["www.arbeitnow.com", "www.arbeitnow.co.uk", "www.arbeitnow.fr", "www.arbeitnow.nl", "www.arbeitnow.ch"]

/** The national site code of an Arbeitnow URL, or null. */
export function siteOf(raw: string | null | undefined): string | null {
  if (!raw) return null
  try {
    return SITE_BY_HOST[new URL(raw).hostname.toLowerCase()] ?? null
  } catch {
    return null
  }
}

export function writeError(error: string, code: string): void {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
}

const UA = "Mozilla/5.0 (compatible; arbeitnow-cli/1.0)"

// The most a request sleeps across all retries. A Retry-After that would push
// past it fails the request at once, so an outage degrades this source quickly
// rather than outlasting the caller's tool timeout.
const RETRY_BUDGET_MS = 30_000

/**
 * The wait a 429/503 asks for via `Retry-After`, in ms, or null when absent or
 * unreadable. Accepts both RFC 9110 forms: delta-seconds and an HTTP-date.
 */
export function retryAfterMs(header: string | null, now = Date.now()): number | null {
  if (!header) return null
  const value = header.trim()
  if (/^\d+$/.test(value)) return Number(value) * 1000
  const date = Date.parse(value)
  if (Number.isNaN(date)) return null
  return Math.max(date - now, 0)
}

export class HttpError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

function statusLine(response: Response): string {
  return response.statusText ? `${response.status} ${response.statusText}` : String(response.status)
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

/**
 * GET with exponential backoff and jitter on 429/5xx (six retries, honouring
 * Retry-After within RETRY_BUDGET_MS). Returns null on a 404 or 410 (what a
 * national site says for another site's job); any other non-2xx throws an
 * HttpError.
 */
async function request(url: string, accept: string): Promise<Response | null> {
  const maxRetries = 6
  let delay = 500
  let waited = 0
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let response: Response
    try {
      response = await fetch(url, {
        headers: { "User-Agent": UA, Accept: accept },
        redirect: "follow",
        signal: AbortSignal.timeout(20000),
      })
    } catch (e) {
      throw new Error(`could not reach ${new URL(url).hostname} (${e instanceof Error ? e.message : String(e)})`)
    }
    if (response.status === 429 || response.status >= 500) {
      if (attempt === maxRetries) throw new HttpError(`Request failed: ${statusLine(response)}`, response.status)
      const wait = Math.max(delay + Math.floor(Math.random() * 500), retryAfterMs(response.headers.get("Retry-After")) ?? 0)
      if (waited + wait > RETRY_BUDGET_MS) {
        throw new HttpError(
          `Request failed: ${statusLine(response)}; the server asked to retry in ${Math.ceil(wait / 1000)}s, past this CLI's ${RETRY_BUDGET_MS / 1000}s retry budget`,
          response.status,
        )
      }
      await sleep(wait)
      waited += wait
      delay = Math.min(delay * 2, 8000)
      continue
    }
    if (response.status === 404 || response.status === 410) return null
    if (!response.ok) throw new HttpError(`Request failed: ${statusLine(response)}`, response.status)
    return response
  }
  throw new Error("Request failed after retries")
}

export async function getJson<T>(url: string): Promise<T | null> {
  const response = await request(url, "application/json")
  if (!response) return null
  const body = (await response.json().catch(() => null)) as T | null
  if (body === null) throw new Error("the API returned an unparseable response body")
  return body
}

/** GET an HTML page; `finalUrl` is where redirects ended (Bun reports it as response.url). */
export async function getHtml(url: string): Promise<{ html: string; finalUrl: string } | null> {
  const response = await request(url, "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8")
  if (!response) return null
  return { html: await response.text(), finalUrl: response.url || url }
}

/** One job as the feed returns it. */
export interface FeedJob {
  slug: string
  company_name?: string
  title?: string
  description?: string
  remote?: boolean
  url?: string
  tags?: string[]
  job_types?: string[]
  location?: string
  created_at?: number
}

export interface FeedPage {
  data?: FeedJob[]
  links?: { next?: string | null }
}

export function feedUrl(market: Market, page: number, visa: boolean): string {
  const p = new URLSearchParams({ page: String(page) })
  if (visa) p.set("visa_sponsorship", "true")
  return `https://${MARKETS[market]}/api/job-board-api?${p.toString()}`
}

/**
 * A search result in the portal-skill contract shape: `id` (the slug, which
 * `detail` accepts), `title`, `company`, `location`, `date` (YYYY-MM-DD) and
 * `url`, missing values `null`. The rest is a permitted superset; `site` is
 * the national site the job is listed on (SITE_BY_HOST).
 * `visa_sponsorship` is true only when the search asked the API for sponsoring
 * ads; otherwise it is null (unknown), never false.
 */
export interface JobResult {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  url: string | null
  market: Market
  site: string | null
  remote: boolean
  tags: string[]
  job_types: string[]
  visa_sponsorship: true | null
  description: string | null
}

/** The contract date (`YYYY-MM-DD`) from the feed's Unix-seconds `created_at`. */
export function contractDate(unixSeconds: number | undefined): string | null {
  if (typeof unixSeconds !== "number" || !Number.isFinite(unixSeconds)) return null
  return new Date(unixSeconds * 1000).toISOString().slice(0, 10)
}

/** An Arbeitnow URL forced to https, or null for anything on another host. */
export function checkedUrl(raw: string | undefined): string | null {
  if (!raw) return null
  try {
    const url = new URL(raw)
    if (!ARBEITNOW_HOST.test(url.hostname)) return null
    url.protocol = "https:"
    return url.toString()
  } catch {
    return null
  }
}

export function toResult(job: FeedJob, market: Market, opts: { visa: boolean; withDescription: boolean }): JobResult {
  const url = checkedUrl(job.url)
  return {
    id: String(job.slug),
    title: cleanText(job.title) || "(untitled)",
    company: cleanText(job.company_name) || null,
    location: cleanText(job.location) || null,
    date: contractDate(job.created_at),
    url,
    market,
    site: siteOf(url),
    remote: job.remote === true,
    tags: Array.isArray(job.tags) ? job.tags.map((t) => cleanText(t)).filter(Boolean) : [],
    job_types: Array.isArray(job.job_types) ? job.job_types.map((t) => cleanText(t)).filter(Boolean) : [],
    visa_sponsorship: opts.visa ? true : null,
    description: opts.withDescription ? cleanHtml(job.description) : null,
  }
}

/** The first JobPosting object in a page's JSON-LD blocks, or null. */
export function extractJobPosting(html: string): Record<string, unknown> | null {
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let parsed: unknown
    try {
      parsed = JSON.parse(m[1])
    } catch {
      continue
    }
    const stack: unknown[] = [parsed]
    while (stack.length) {
      const item = stack.pop()
      if (Array.isArray(item)) {
        stack.push(...item)
      } else if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>
        const type = obj["@type"]
        if (type === "JobPosting" || (Array.isArray(type) && type.includes("JobPosting"))) return obj
        if (obj["@graph"]) stack.push(obj["@graph"])
      }
    }
  }
  return null
}

function numericEntity(cp: number): string {
  return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : ""
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => numericEntity(parseInt(dec, 10)))
    .replace(/&#[xX]([0-9a-fA-F]+);/g, (_, hex) => numericEntity(parseInt(hex, 16)))
    .replace(/&nbsp;/g, " ")
    .replace(/&hellip;/g, "…")
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—")
    .replace(/&[lr]squo;/g, "'")
    .replace(/&[lr]dquo;/g, '"')
}

/** Visible text of a short field: hidden markup dropped, tags stripped, entities decoded, whitespace collapsed. */
export function cleanText(value: string | null | undefined): string {
  if (!value) return ""
  return decodeHtmlEntities(visibleHtml(value).replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * A description's HTML as readable prose: block and line-break tags become
 * newlines, entities are decoded, tags removed. Null for empty input.
 */
export function cleanHtml(html: string | null | undefined): string | null {
  if (!html) return null
  const withBreaks = visibleHtml(html)
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|ul|ol|div|h\d)>/gi, "\n")
  const text = decodeHtmlEntities(withBreaks.replace(/<[^>]+>/g, " "))
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
  return text || null
}

/**
 * Characters a reader of the posting never sees but a model reading this
 * output does: C0/C1 controls other than tab, newline and carriage return, the
 * soft hyphen, bidi marks/embeddings/overrides/isolates, zero-width characters
 * and invisible operators, the BOM, variation selectors, and Unicode tag
 * characters (U+E0000-E007F), which can spell out a whole hidden instruction.
 * Listing text is third-party data, and these arrive raw in a portal's JSON or
 * markup as easily as through a numeric entity.
 */
const INVISIBLE_CHARS =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F­؜᠎​-‏‪-‮⁠-⁯︀-️﻿\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}]/gu

/** Strip INVISIBLE_CHARS from every string in a result, recursively: the CLI's output boundary. */
export function stripInvisible<T>(value: T): T {
  if (typeof value === "string") return value.replace(INVISIBLE_CHARS, "") as T
  if (Array.isArray(value)) return value.map(stripInvisible) as T
  if (value !== null && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, stripInvisible(v)])) as T
  }
  return value
}

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"])

/** Whether an opening tag's attributes keep it from rendering: `hidden`, or an inline style that hides it. */
function isHiddenTag(attrs: string): boolean {
  for (const m of attrs.matchAll(/([^\s"'=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
    const name = m[1].toLowerCase()
    const value = m[2] ?? m[3] ?? m[4] ?? ""
    if (name === "hidden") return true
    if (name === "style" && /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden|mso-hide\s*:\s*all)\b/i.test(value)) {
      return true
    }
  }
  return false
}

/**
 * Drop markup a browser never renders - comments (including Word's
 * conditional ones), <script>/<style>/<template> blocks, and elements marked
 * hidden - before tags are stripped. A plain tag strip keeps their text, which
 * hands the model words the posting's reader never saw. CSS-only tricks
 * (off-screen, zero font size) need a renderer and are not caught here.
 */
export function visibleHtml(html: string): string {
  const src = html
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .replace(/<(script|style|template)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, "")
  // One pass, collecting what is kept: slicing the string per hidden element
  // would make a page full of them quadratic.
  const open = /<([a-zA-Z][a-zA-Z0-9-]*)(\s[^>]*)?>/g
  const kept: string[] = []
  let from = 0
  let m: RegExpExecArray | null
  while ((m = open.exec(src)) !== null) {
    if (!m[2] || !isHiddenTag(m[2])) continue
    const tag = m[1].toLowerCase()
    let end = open.lastIndex
    if (!VOID_TAGS.has(tag) && !m[0].endsWith("/>")) {
      // Skip to the matching close tag, counting nested same-name elements. An
      // unclosed hidden element runs to the end: failing closed drops visible
      // text, failing open would leak the hidden text.
      const same = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi")
      same.lastIndex = end
      end = src.length
      let depth = 1
      let s: RegExpExecArray | null
      while ((s = same.exec(src)) !== null) {
        if (s[1]) depth--
        else if (!s[0].endsWith("/>")) depth++
        if (depth === 0) {
          end = same.lastIndex
          break
        }
      }
    }
    kept.push(src.slice(from, m.index))
    from = end
    open.lastIndex = end
  }
  kept.push(src.slice(from))
  return kept.join("")
}
