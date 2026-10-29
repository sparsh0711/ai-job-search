# Search Queries for Job Scraper

<!-- SETUP: Customize these queries based on your skills, target roles, and location -->

## Installed portal CLIs (primary for `/scrape`)

`/scrape` discovers every portal skill under `.agents/skills/*/SKILL.md` and runs its CLI first. Shipped country-agnostic CLIs include `linkedin-search` and `freehire-search`; Danish demos and any skill you add with `/add-portal` are included the same way. You do **not** need a matching `site:` line below for those CLIs to run.

The `site:` query templates in this file are the **WebSearch fallback** — for portals without a CLI, company career pages, or when a CLI fails.

**Language scope:** write every query category in every language listed in your CLAUDE.md Languages table (typically 1-2, sometimes more). A posting requiring a language you have *not* declared, as a job condition, is excluded before scoring; a posting requiring a *higher level* than you declared in a language you *do* work in is flagged for your own judgment, not excluded — see `04-job-evaluation.md`'s Language Gate, the single source of truth for this rule. Translate each category's keywords rather than machine-translating word-for-word (e.g. "Frontend Developer" -> "Desarrollador Frontend", not a literal word-for-word translation) if you work in more than one language.

## Search Sites

Primary (portal CLIs, run first):
- **`linkedin-search`** - any market, any sector. Run per place: `"Bengaluru, Karnataka, India"`, `"Hyderabad, Telangana, India"`, `"Pune, Maharashtra, India"`, `"Gurugram, Haryana, India"`, `"Noida, Uttar Pradesh, India"`, `"Jaipur, Rajasthan, India"`, `"India"` (remote), `"United Kingdom"`, `"Germany"`, `"Netherlands"`, `"Ireland"`, `"Luxembourg"`, `"European Union"`. Personal use, keep volume low.
- **`freehire-search`** - tech roles: `--country IN`, `--region uk`, `--country DE,NL,IE,LU`, `--region eu`.
- **`arbeitnow-search`** - UK and Europe, free: `-m uk` for the UK; the EU feed with `--site de,nl,fr,ch`. Add `--visa` to keep only sponsoring employers, which this candidate needs outside India.

Secondary (WebSearch `site:` fallback - boards without a CLI):
- **India:** naukri.com, foundit.in, in.indeed.com
- **UK:** reed.co.uk, totaljobs.com, cv-library.co.uk, uk.indeed.com
- **Europe:** stepstone.de (Germany), irishjobs.ie (Ireland), jobs.lu (Luxembourg)
- **Company career pages:** PwC, Deloitte, EY, KPMG (forensic, cyber incident response, cyber risk) in India and the UK

**Query language:** English only. Indian, UK and most European cyber postings use English titles. A German query would mostly surface roles needing more German than the candidate's basic level, and Hindi titles are not used in postings.

## Query Categories

Queries are grouped by priority. Combine each query with the location terms from the Location Filter below. The candidate is an early-career MSc graduate: add "graduate", "junior", "associate" or "entry level" variants where a board supports it.

**Organize by function, not job title.** The same underlying work carries different titles across companies and markets. Each category below names the function and lists several title variants.

### Priority 1: Cyber incident investigation, forensics and SOC

Strongest and most wanted direction (PwC-style forensic and incident response roles).

Titles: SOC Analyst, Security Operations Analyst, Cyber Security Analyst, Incident Response Analyst, Cyber Incident Response Associate, Digital Forensics Analyst, Forensic Technology Associate, Threat Hunting Analyst, Graduate Cyber Security Analyst.

```
site:naukri.com "SOC Analyst" Bengaluru OR Hyderabad OR Pune
site:naukri.com "Incident Response" analyst Gurugram OR Noida OR Jaipur
site:linkedin.com/jobs "Digital Forensics" analyst India
site:reed.co.uk "SOC Analyst" graduate OR junior
site:linkedin.com/jobs "Incident Response Analyst" "United Kingdom" OR Ireland
site:pwc.in OR site:pwc.co.uk forensic technology associate cyber
```

### Priority 2: AI red teaming and security evaluation

The candidate's most direct paid experience (Handshake AI contract). Often remote contracts, so workable from India without sponsorship.

Titles: AI Red Teamer, AI Red Team Specialist, AI Security Researcher, Red Team Contractor (AI), AI Safety Evaluator, LLM Security Engineer, Security Task Author, Cybersecurity AI Trainer.

```
site:linkedin.com/jobs "AI red team" remote
site:linkedin.com/jobs "red teaming" "AI" security contractor
"AI security" OR "LLM security" evaluator remote contract cybersecurity
site:linkedin.com/jobs "AI safety" evaluator security India OR remote
```

### Priority 3: Detection engineering and security engineering

SentinelOps maps directly onto this work.

Titles: Detection Engineer, Junior Security Engineer, SIEM Engineer, Threat Detection Analyst, Security Monitoring Engineer, Microsoft Sentinel Engineer.

```
site:linkedin.com/jobs "Detection Engineer" India OR "United Kingdom" OR Netherlands
site:naukri.com "SIEM" engineer Sentinel OR KQL Bengaluru OR Hyderabad OR Pune
site:stepstone.de "Detection Engineer" OR "SOC Engineer" English
site:irishjobs.ie "Security Engineer" graduate OR junior
```

### Priority 4: Cyber risk, GRC and advisory

The MSc dissertation (NIST CSF 2.0, CyBOK, controls) is the anchor.

Titles: Cyber Risk Analyst, GRC Analyst, Information Security Analyst, Cyber Security Consultant (Graduate), Technology Risk Associate, ISO 27001 Analyst.

```
site:linkedin.com/jobs "GRC Analyst" OR "Cyber Risk Analyst" India
site:naukri.com "ISO 27001" analyst Gurugram OR Bengaluru OR Pune
site:linkedin.com/jobs "Cyber Risk" graduate OR associate "United Kingdom"
site:jobs.lu "cyber security" OR "information security" analyst
```

## Location Filter

The candidate lives in India and is **open to relocation**, so this is a preference order, not a commute radius. Location alone never excludes a role here; work rights are judged by `04-job-evaluation.md`'s Eligibility Gate.
- **Ideal:** Bengaluru, Hyderabad, Pune, Delhi NCR (Gurugram, Noida, New Delhi), Jaipur; remote roles workable from India (IST)
- **Acceptable:** any other Indian city (open to relocation across India)
- **Acceptable with visa sponsorship:** United Kingdom; Germany, Netherlands, Ireland, Luxembourg; other European countries with strong cyber markets. These need employer sponsorship: prefer postings that say so, and use `arbeitnow-search --visa`.
- **Flag:** roles outside India, the UK and Europe; any role requiring citizenship or security clearance (usually ineligible)

## Language Filter

Your working languages and levels are in CLAUDE.md's Languages table. When filtering scraped results, apply `04-job-evaluation.md`'s Language Gate: a posting requiring a language you haven't declared at all is excluded; a posting requiring a higher level than you declared in a language you do work in is not excluded, flag it clearly instead (see `job-scraper/SKILL.md`'s Step 3 "Quick Fit Assessment" for how the flag surfaces in `/scrape` output). Postings simply *written* in a language you don't work in, that don't require it on the job, are fine.

## Date Filter

Only include jobs posted within the last 14 days, or with an application deadline that has not yet passed. If a posting date cannot be determined, include it but flag as "date unknown".

## Adapting Queries

If the user specifies a focus area, select queries from the matching category and also generate 2-3 custom queries for that focus. For example:
- "/scrape [focus_area]" -> relevant category queries + custom focus-specific queries
