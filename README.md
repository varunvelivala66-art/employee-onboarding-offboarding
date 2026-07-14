# Employee Onboarding & Offboarding Automation (ServiceNow)

A ServiceNow-based capstone project that replaces manual, email-driven employee
lifecycle handoffs between **HR, IT, Facilities and Security** with a single
catalog-driven workflow — automated task assignment, SLA monitoring, and
real-time dashboards for HR.

This repo contains:

| Path | What it is |
|---|---|
| `index.html`, `styles.css`, `app.js` | A working front-end simulation of the system (Service Catalog, Task Board, SLA Dashboard, Reports, Access Control matrix) — runs standalone in any browser, no server required |
| `docs/architecture.md` | The actual ServiceNow implementation design: catalog item structure, Flow Designer flow, SLA definitions, ACL rules, and table/field schema |
| `docs/demo-script.md` | A 5-minute walkthrough script for presenting the demo to a mentor/reviewer |

## Live demo & source

> **Fill these in before sharing with your mentor:**

- **Live demo:** `https://<your-username>.github.io/<repo-name>/` — deploy in
  under a minute with GitHub Pages (see below).
- **GitHub repository:** `https://github.com/<your-username>/<repo-name>`

### Deploying the demo (GitHub Pages, ~2 minutes)
1. Create a new GitHub repo and push everything in this folder to it.
2. In the repo, go to **Settings → Pages**.
3. Under **Source**, choose the `main` branch and `/ (root)` folder, then **Save**.
4. GitHub gives you a URL like `https://<username>.github.io/<repo>/` — that's your demo link.
5. Paste both links into your team's project board (Overview / Kanban card).

## Running locally

No build step or dependencies. Either:
- Open `index.html` directly in a browser, or
- Serve it locally: `python3 -m http.server 8080` from this folder, then visit `http://localhost:8080`.

Data (requests, tasks, board state) persists in the browser's local storage,
so the Task Board and SLA Dashboard stay interactive across visits. Use
**About This Build → Reset demo data** to restore the sample dataset.

## What the project automates

**Onboarding** (SLA: 3 business days per task)
1. HR raises a *New Employee Onboarding* catalog request.
2. The request fans out into catalog tasks: AD/account provisioning and
   hardware (IT), desk & badge (Facilities), background-check sign-off
   (Security), and induction scheduling (HR).
3. Each task runs against its own SLA clock; breaches escalate to the team lead.
4. HR gets a live dashboard of stage, owner, and time-to-breach for every request.

**Offboarding** (SLA: 1 business day per task — security-sensitive, tighter window)
1. HR (or a manager) raises an *Employee Offboarding* request on the employee's last day.
2. Tasks fan out to revoke access (IT), recover hardware (IT), deactivate
   badge & recover desk (Facilities), revoke clearances (Security), and close
   out the exit interview (HR).
3. Same SLA + escalation + dashboard treatment as onboarding, on a tighter clock.

## Skills demonstrated

- **ServiceNow Certified System Administrator (CSA)** fundamentals — tables, records, workflows
- **Service Catalog** — catalog items, variables, request → task fan-out
- **Design Flow (Flow Designer)** — trigger → fulfilment → approval → closure flow
- **Service-Level Agreement (SLA)** — per-task SLA definitions, breach handling, escalation
- **Access Controls (ACL)** — role- and team-scoped read/write rules
- **Dashboard** — real-time SLA and compliance reporting for HR
- **Process Analysis** — mapping the manual process this replaces and where automation adds value
- **Problem Solving** — reconciling cross-team ownership, conflicting SLAs, and exception handling

See `docs/architecture.md` for how each of these maps to the actual ServiceNow build.

## Project structure

```
.
├── index.html              # App shell + all views
├── styles.css              # Design system (ops-board visual language)
├── app.js                  # State, rendering, SLA math, board drag-and-drop
├── README.md                # This file
└── docs/
    ├── architecture.md      # ServiceNow implementation design
    └── demo-script.md       # Walkthrough script for reviewers
```
