---
framework_version: 1.1.1
---

# Candidate Profile

<!-- SETUP: This file is populated by running /setup -->
<!-- After running /setup, all sections will be filled with your actual information -->

## Identity
- **Name:** Sparsh Sachan
- **Location:** India (IST, UTC+5:30)
- **Phone:** +91 95719 85593 (India) | +44 7477 561770 (UK) - both go on CVs
- **Email:** sparshsachansps@gmail.com
- **LinkedIn:** https://www.linkedin.com/in/sparsh-sachan-b7a79616b
- **GitHub:** https://github.com/sparsh0711
- **Status:** Available immediately. Most recent work: independent remote contract with Handshake AI (Jun 2026 - Sep 2026).
- **Citizenship / work rights:** Indian citizen. Needs visa sponsorship for UK and EU roles.
- **Constraints:** Open to relocation across India, and to the UK or Europe for the right role. Also open to remote contracts worked from India (IST, flexible hours).
- **Shift work:** Can work rotating shifts, including nights, weekends and public holidays (confirmed by the candidate 2026-10-29). No prior shift or 24/7 work experience.

### Rules for every CV and letter
- **Never name the client project** behind the Handshake AI contract. Write "Handshake AI" only.
- **SentinelOps' six attack categories have two valid groupings** (see Independent Projects). Use one per document, matched to the role; never mix them or call it seven categories.
- **In-progress certifications** (SC-500, TryHackMe SOC Level 1) always carry "in progress".

### Languages
<!-- Every language you can work in professionally, with your honest level. Used by the
Language Gate in 04-job-evaluation.md and by job-scraper/search-queries.md's query-language
generation. Omit any language you don't actually work in - an undeclared language is treated as
a hard no, not a gap to smooth over. -->

| Language | Level | Notes |
|----------|-------|-------|
| English | Fluent | Working language; MSc completed in the UK |
| Hindi | Native | |
| German | Basic | As stated on the PwC CV; the other CVs list it without a level |

## Education

| Degree | Period | Institution | Key Topics |
|--------|--------|-------------|------------|
| MSc Cyber Security (Merit) | Graduated Feb 2026 | University of the West of England (UWE Bristol), UK | Dissertation (IEEE format): "Enhancing Cyber Resilience for UK Retail Microbusinesses: A NIST CSF 2.0 and CyBOK-Aligned Implementation Guide". Combined survey data and research on payment fraud, phishing and ransomware to produce a threat model, prioritised controls, a sector checklist, incident-response prompts and staff-awareness messages. Coursework: Incident Response, Threat Modelling, Security Monitoring, Computer Network Security, Web Application Security, Ethical Hacking, IoT Systems Security |
| Bachelor of Computer Applications (BCA) | 2018 - 2021 | Lovely Professional University, India | Final-year project: Secure Passenger Baggage Management System using RFID/QR validation and backend security controls |

## Professional Experience

### Security Task Engineer / AI Red-Team Contributor - Handshake AI (Jun 2026 - Sep 2026)
Independent contract, remote
- Designed original security evaluation tasks for frontier AI coding agents from scratch, including binary-exploitation and cryptanalysis challenges. Packaged each as a Dockerized environment with task instructions, a working reference solution (reference exploit) and automated tests that grade the agent's output.
- Built vulnerable C services and hardened setuid binaries with privilege separation, root-only per-run secrets and decoy outputs, so the challenges could only be solved by real analysis, not shortcuts.
- Wrote reference exploits in Python and NumPy, including correlation power analysis (CPA) key recovery and lattice-based (LLL / Hidden Number Problem) attacks on cryptographic random number generators.
- Reviewed agent trajectories to find where and why agents failed, then tuned task parameters and tightened tests, bringing agent pass rates to 0% on most tasks (≤10% on all). Every task stayed solvable by its documented reference.
- Worked through a strict multi-stage quality and compliance process: Docker containers on digest-pinned images, pytest verifiers, static analysis, similarity detection, oracle validation and pass@k difficulty gates. Revised each package against a two-layer review (R1 and R2), to detailed project guidelines and per-task time limits.
- Checked that each task's instructions matched what its verifier tested, so outcomes reflected real capability gaps and could be reproduced.

## Independent Projects
- **SentinelOps** (solo; https://github.com/sparsh0711/SentinelOps): a local-first Windows security log analyser, investigation dashboard and detection-engineering platform, built in Python, JavaScript, PowerShell and SQLite.
  - Collects and parses Windows event logs (Security, System, Application, PowerShell, Defender, Sysmon) and normalises and correlates data from 6 log formats (EVTX, JSON, JSONL, CSV, LOG, TXT). Logs and analysis history stay on the local machine (service bound to 127.0.0.1).
  - Custom and Sigma-imported rule-based detections across 6 attack categories. Two valid groupings, one per document:
    - *Investigation / forensic framing:* failed authentication, brute force, password spraying, suspicious PowerShell, privilege activity, suspicious IP activity.
    - *Detection-engineering / offensive framing:* brute force and password spraying, suspicious PowerShell, privilege-escalation indicators, suspicious IP activity, multi-stage attack chains, failed logins.
  - Event correlation into incidents and multi-stage attack behaviour; rebuilt investigation timelines; risk scoring; MITRE ATT&CK mapping and heatmap; IOC matching across 5 entity types; evidence-grounded AI incident summaries.
  - Exportable HTML/PDF investigation reports; SQLite analysis history and collection checkpoints so each analysis can be traced and repeated. Evidence collection, event timelines and incident documentation ready for handoff (wording from the PwC Forensic CV).
  - Planned and shipped iterative releases from v1.0 to v2.0, adding live event collection.
- **Offensive Security Assessments and Labs** (controlled environment):
  - Linux privilege escalation: assessed PATH hijacking, cron-job abuse, SUID binaries and sudo misconfigurations using LinPEAS and GTFOBins; mapped findings to MITRE ATT&CK and documented mitigations.
  - Network attack simulation: captured and analysed TCP/IP traffic with Wireshark and Netcat to validate attack and detection scenarios.
  - Web attack analysis: reviewed Akamai WAF traffic for reconnaissance and suspicious HTTP requests, applying the OWASP Top 10 to improve detection accuracy.
  - USB HID proof of concept: keystroke-injection payloads on a Raspberry Pi Pico in a controlled lab, with documented defensive controls.
- **Personal security lab**: detection engineering, attack simulation and investigation workflows.

## Technical Skills

### Programming & ML
- **Python** (primary): NumPy, pytest, SQLite; exploit development, log parsing and normalisation, data analysis
- **Bash**, **PowerShell**, **SQL**, **KQL**, **C** (vulnerable services, setuid binaries), **JavaScript**
- **Docker** (digest-pinned images on the Handshake contract; listed as working knowledge on one CV), **Git**

### Domain Expertise
- **Investigation and incident response:** security event investigation, incident response lifecycle, evidence collection, investigation timelines, Windows EVTX and Sysmon log analysis, IOC matching, threat hunting, security report writing
- **Detection engineering:** Sigma rules, event correlation, MITRE ATT&CK, risk scoring
- **Offensive security:** Linux privilege escalation, OWASP Top 10 web attack patterns, reconnaissance analysis, network attack simulation, HID payload development, binary exploitation, cryptanalysis (CPA, lattice / HNP attacks), static analysis, reverse engineering fundamentals, vulnerability assessment
- **AI agent evaluation / AI red teaming:** task and environment design, reference solutions, test and verifier design, agent trajectory review, structured quality review
- **Risk, controls and compliance:** NIST CSF 2.0, CyBOK, ISO 27001 readiness, STRIDE threat modelling, risk assessment and prioritisation, gap analysis, control mapping, audit-support documentation
- **Financial-crime risk:** MSc research on payment fraud, phishing, ransomware and barriers to adopting security measures
- **Technical communication:** incident reports, assessment write-ups, IEEE research writing, plain-language checklists, staff-awareness messages, structured feedback

### Software & Tools
- Microsoft Sentinel, KQL, Microsoft Excel, Power BI (working knowledge), LinPEAS, GTFOBins, Wireshark, Netcat, Akamai WAF, SQLite, Docker, Git, pytest, Raspberry Pi Pico; Windows, Linux

## Certifications and Training
- Microsoft SC-500 (Cloud and AI Security Engineer Associate), **in progress**
- TryHackMe SOC Level 1, **in progress**
- Forage virtual experience programmes: Deloitte Cyber (June 2026), Mastercard Cybersecurity (May 2024)

## Publications
None. The MSc dissertation is unpublished (IEEE format).

## Awards
None listed.

## References
Available upon request.
