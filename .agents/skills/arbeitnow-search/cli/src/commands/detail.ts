import {
  ARBEITNOW_HOST,
  DETAIL_HOSTS,
  checkedUrl,
  cleanHtml,
  cleanText,
  extractJobPosting,
  getHtml,
  stripInvisible,
  writeError,
} from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

export interface JobDetail {
  id: string
  title: string
  company: string | null
  location: string | null
  country: string | null
  date: string | null
  valid_through: string | null
  employment_type: string | null
  url: string
  description: string | null
}

/**
 * The page URLs to try for an input: a job-page or /view/ URL on an Arbeitnow
 * host as given, or a bare slug through /view/<slug>, which redirects to the
 * job page - on each national site in turn, since only the listing site
 * answers. Anything else - a URL on another host above all, such as an
 * employer's apply link - is null.
 */
export function candidateUrls(input: string): string[] | null {
  const trimmed = input.trim()
  if (/^https?:\/\//i.test(trimmed) || /^[a-z0-9.-]+\.[a-z]{2,}\//i.test(trimmed)) {
    let url: URL
    try {
      url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
    } catch {
      return null
    }
    if (!ARBEITNOW_HOST.test(url.hostname)) return null
    if (!/^\/(?:jobs\/companies\/[^/]+|view)\/[a-z0-9][a-z0-9-]*\/?$/i.test(url.pathname)) return null
    url.protocol = "https:"
    url.search = ""
    url.hash = ""
    return [url.toString()]
  }
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(trimmed)) return null
  return DETAIL_HOSTS.map((host) => `https://${host}/view/${trimmed.toLowerCase()}`)
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null
}

/** "London, ENGLAND" and "GB" from schema.org jobLocation (an object or a list of them). */
function places(jobLocation: unknown): { location: string | null; country: string | null } {
  const list = Array.isArray(jobLocation) ? jobLocation : jobLocation ? [jobLocation] : []
  const locs: string[] = []
  const countries: string[] = []
  for (const place of list) {
    const addr = (place as { address?: Record<string, unknown> })?.address ?? {}
    const country = addr.addressCountry
    const countryName = str(country) ?? str((country as { name?: unknown })?.name)
    const loc = [str(addr.addressLocality), str(addr.addressRegion)].filter(Boolean).join(", ")
    if (loc && !locs.includes(loc)) locs.push(loc)
    if (countryName && !countries.includes(countryName)) countries.push(countryName)
  }
  return { location: locs.length ? cleanText(locs.join("; ")) : null, country: countries.length ? countries.join(", ") : null }
}

export function parseDetail(html: string, finalUrl: string): JobDetail | null {
  const posting = extractJobPosting(html)
  if (!posting) return null
  const url = checkedUrl(finalUrl) ?? finalUrl
  const slug = new URL(url).pathname.split("/").filter(Boolean).pop() ?? ""
  const employment = posting.employmentType
  const { location, country } = places(posting.jobLocation)
  return {
    id: slug,
    title: cleanText(str(posting.title)) || "(untitled)",
    company: cleanText(str((posting.hiringOrganization as { name?: unknown })?.name)) || null,
    location,
    country,
    date: str(posting.datePosted)?.slice(0, 10) ?? null,
    valid_through: str(posting.validThrough)?.slice(0, 10) ?? null,
    employment_type: Array.isArray(employment) ? employment.join(", ") || null : str(employment),
    url,
    description: cleanHtml(str(posting.description)),
  }
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const urls = candidateUrls(opts.id)
  if (!urls) {
    writeError(`Could not read an Arbeitnow job slug or job-page URL from "${opts.id}"`, "BAD_ID")
    return 1
  }
  try {
    let page: { html: string; finalUrl: string } | null = null
    for (const url of urls) {
      page = await getHtml(url)
      if (page) break
    }
    if (!page) {
      writeError("Job not found (it may have expired)", "NOT_FOUND")
      return 1
    }
    // A redirect that leaves Arbeitnow is not this portal's posting.
    if (!ARBEITNOW_HOST.test(new URL(page.finalUrl).hostname)) {
      writeError(`The job page redirected off Arbeitnow, to ${new URL(page.finalUrl).hostname}`, "DETAIL_FAILED")
      return 1
    }
    const job = parseDetail(page.html, page.finalUrl)
    if (!job) {
      writeError("The job page carries no JobPosting data; its markup may have changed (see url-reference.md)", "PARSE_FAILED")
      return 1
    }
    const clean = stripInvisible(job)
    if (opts.format === "plain") {
      const facts = [
        clean.employment_type ? `Employment: ${clean.employment_type}` : "",
        clean.date ? `Posted: ${clean.date}` : "",
        clean.valid_through ? `Listed until: ${clean.valid_through}` : "",
      ].filter(Boolean)
      const sections = [
        `${clean.title}\n${clean.company ?? "—"} · ${clean.location ?? "—"}${clean.country ? ` (${clean.country})` : ""}`,
        facts.join("\n"),
        clean.description ?? "(no description)",
        `URL: ${clean.url}`,
      ].filter(Boolean)
      process.stdout.write(sections.join("\n\n") + "\n")
    } else {
      process.stdout.write(JSON.stringify(clean, null, 2) + "\n")
    }
    return 0
  } catch (e) {
    writeError(e instanceof Error ? e.message : String(e), "DETAIL_FAILED")
    return 1
  }
}
