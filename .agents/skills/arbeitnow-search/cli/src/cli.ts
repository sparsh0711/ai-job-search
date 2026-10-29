#!/usr/bin/env bun
// Self-contained CLI for searching jobs on Arbeitnow's free public job board
// API - Europe (www.arbeitnow.com) and the UK (www.arbeitnow.co.uk). No key,
// no external CLI framework, zero runtime dependencies: it runs anywhere `bun`
// is available.
//
// Personal, non-commercial use (Arbeitnow's terms). The API asks callers not
// to abuse it; search pages through a feed, so keep --max-pages modest.

import { runSearch, type SearchOpts } from "./commands/search.js"
import { runDetail, type DetailOpts } from "./commands/detail.js"
import { MARKETS, SITE_CODES, type Market } from "./helpers.js"

interface Flags {
  _: string[]
  [k: string]: string | boolean | string[]
}

function parseFlags(argv: string[]): Flags {
  const flags: Flags = { _: [] }
  const alias: Record<string, string> = { q: "query", l: "location", m: "market", n: "limit" }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith("--") || a.startsWith("-")) {
      const key = alias[a.replace(/^-+/, "")] ?? a.replace(/^-+/, "")
      const next = argv[i + 1]
      if (next === undefined || next.startsWith("-")) {
        flags[key] = true
      } else {
        flags[key] = next
        i++
      }
    } else {
      ;(flags._ as string[]).push(a)
    }
  }
  return flags
}

const HELP = `arbeitnow-cli — search jobs on Arbeitnow (Europe and the UK), free, no key

USAGE
  bun run src/cli.ts search [flags]
  bun run src/cli.ts detail <slug|url> [--format json|plain]

SEARCH FLAGS
  --market, -m <eu|uk>    Which feed: eu (default; every national site, UK included) or uk
                          (the UK site only, reaching further back).
  --query, -q <text>      Keywords; every word must appear (whole words, case-insensitive).
  --title-only            Match --query against title and tags only, not the description.
  --location, -l <text>   Location text to match; comma-separated alternatives, e.g. "Berlin,München".
  --site <codes>          National sites to keep: de, uk, fr, nl, ch (comma-separated).
  --remote                Remote jobs only.
  --visa                  Only jobs Arbeitnow lists as offering visa sponsorship.
  --jobage <days>         Posted within N days. Default 7.
  --max-pages <n>         Feed pages to scan at most, 1-60. Default 25 (a page is 100-300 jobs).
  --description           Include each job's full description in the results.
  --page <n>              1-indexed page of the matches. Default 1.
  --limit, -n <n>         Matches per page, 1-100. Default 25.
  --format <fmt>          json (default) | table | plain.

EXAMPLES
  bun run src/cli.ts search -q "data analyst" -l "Berlin,München" --format table
  bun run src/cli.ts search -m uk -q "software engineer" -l London --jobage 3 --format table
  bun run src/cli.ts search -q "python" --visa --site nl,de --format table
  bun run src/cli.ts detail technical-architect-london-310155 --format plain

The API has no keyword search: 'search' pages through the newest-first feed and
filters locally, so a long --jobage costs more requests.
Personal, non-commercial use (Arbeitnow terms). Keep volume low.
`

// Long-form flag names each command accepts (parseFlags resolves the short
// aliases before validation). "help"/"h" pass so `search --help` still prints
// usage.
const KNOWN_FLAGS: Record<string, Set<string>> = {
  search: new Set([
    "market", "query", "title-only", "location", "site", "remote", "visa", "jobage", "max-pages", "description",
    "page", "limit", "format", "help", "h",
  ]),
  detail: new Set(["format", "help", "h"]),
}

const BOOLEAN_FLAGS = ["title-only", "remote", "visa", "description"]

function badArg(error: string): number {
  process.stderr.write(JSON.stringify({ error, code: "BAD_ARG" }) + "\n")
  return 1
}

/** --market's value, "eu" when absent, or null when invalid. */
function parseMarket(raw: string | boolean | string[] | undefined): Market | null {
  if (raw === undefined) return "eu"
  return typeof raw === "string" && Object.hasOwn(MARKETS, raw.toLowerCase()) ? (raw.toLowerCase() as Market) : null
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2)
  const flags = parseFlags(argv)
  const cmd = (flags._ as string[])[0]

  if (!cmd || flags.help || flags.h) {
    process.stdout.write(HELP)
    return cmd ? 0 : 1
  }

  // Reject unknown flags instead of silently discarding them: a discarded
  // filter changes what the search returns with no error.
  const knownFlags = KNOWN_FLAGS[cmd]
  if (knownFlags) {
    for (const key of Object.keys(flags)) {
      if (key === "_" || knownFlags.has(key)) continue
      process.stderr.write(
        JSON.stringify({
          error: `unknown flag --${key} for '${cmd}' - flags are never silently ignored, because a discarded filter changes what the search returns; see --help for the supported flags`,
          code: "UNKNOWN_FLAG",
        }) + "\n",
      )
      return 1
    }
  }

  const market = parseMarket(flags.market)
  if (!market) return badArg(`--market must be eu or uk, got ${typeof flags.market === "string" ? `"${flags.market}"` : "no value"}`)

  if (cmd === "search") {
    // A switch that swallowed the next word ("--remote London") would drop that
    // word's meaning silently, so a switch takes no value.
    for (const name of BOOLEAN_FLAGS) {
      if (flags[name] !== undefined && flags[name] !== true) return badArg(`--${name} is a switch and takes no value, got "${flags[name]}"`)
    }
    // A present text flag needs a value: parseFlags stores a bare flag as true
    // and an empty string as "", and either would otherwise drop the filter.
    for (const name of ["query", "location", "site"]) {
      const v = flags[name]
      if (v !== undefined && (typeof v !== "string" || !v.trim())) return badArg(`--${name} requires a non-empty value`)
    }
    if (flags["title-only"] && flags.query === undefined) return badArg("--title-only needs --query")
    const sites = typeof flags.site === "string" ? flags.site.toLowerCase().split(",").map((s) => s.trim()).filter(Boolean) : []
    const badSite = sites.find((s) => !SITE_CODES.includes(s))
    if (badSite) return badArg(`--site takes ${SITE_CODES.join(", ")} (comma-separated), got "${badSite}"`)

    const fmt = flags.format !== undefined ? String(flags.format) : "json"
    if (!["json", "table", "plain"].includes(fmt)) return badArg(`--format must be one of json|table|plain, got "${fmt}"`)

    // Number(), not parseInt(): parseInt truncates, so "--jobage 0.5" would
    // become 0 and silently change the window. Whole numbers >= 1 only.
    const ints: Record<string, number> = {}
    for (const name of ["jobage", "max-pages", "page", "limit"]) {
      const raw = flags[name]
      if (raw === undefined) continue
      const val = typeof raw === "string" ? Number(raw.trim()) : NaN
      if (!Number.isInteger(val) || val < 1) return badArg(`--${name} must be a whole number of at least 1, got "${raw}"`)
      ints[name] = val
    }
    if ((ints["max-pages"] ?? 0) > 60) return badArg(`--max-pages must be at most 60, got "${ints["max-pages"]}"`)
    if ((ints.limit ?? 0) > 100) return badArg(`--limit must be at most 100, got "${ints.limit}"`)

    const opts: SearchOpts = {
      market,
      query: typeof flags.query === "string" ? flags.query.trim() : undefined,
      titleOnly: flags["title-only"] === true,
      location: typeof flags.location === "string" ? flags.location.trim() : undefined,
      sites,
      remote: flags.remote === true,
      visa: flags.visa === true,
      jobage: ints.jobage ?? 7,
      maxPages: ints["max-pages"] ?? 25,
      page: ints.page ?? 1,
      limit: ints.limit ?? 25,
      withDescription: flags.description === true,
      format: fmt as SearchOpts["format"],
      pageDelayMs: 250,
    }
    return runSearch(opts)
  }

  if (cmd === "detail") {
    const id = (flags._ as string[])[1]
    if (!id) {
      process.stderr.write(JSON.stringify({ error: "detail requires a <slug|url>", code: "NO_ID" }) + "\n")
      return 1
    }
    const fmt = flags.format !== undefined ? String(flags.format) : "json"
    if (!["json", "plain"].includes(fmt)) return badArg(`--format must be one of json|plain, got "${fmt}"`)
    const opts: DetailOpts = { id, format: fmt as DetailOpts["format"] }
    return runDetail(opts)
  }

  process.stderr.write(JSON.stringify({ error: `Unknown command "${cmd}"`, code: "BAD_CMD" }) + "\n")
  return 1
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    process.stderr.write(
      JSON.stringify({
        error: e instanceof Error ? e.message : String(e),
        code: "INTERNAL_ERROR",
      }) + "\n",
    )
    process.exit(1)
  })
