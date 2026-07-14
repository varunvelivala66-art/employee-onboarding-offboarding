# Demo Script — 5 Minute Walkthrough

Use this order when presenting to your mentor/reviewer.

1. **Overview** — Open on the Overview tab. Point out the SLA compliance
   ring in the hero panel and the "Requests in flight" table — this is the
   single view that replaces the old spreadsheet.

2. **Service Catalog** — Click *Raise a request →*. Show the two catalog
   items (Onboarding / Offboarding) and open the onboarding form. Point out
   the fulfilment checklist — each checked item becomes its own `SCTASK`
   assigned to the right team. Submit a sample request.

3. **Task Board** — You'll land here automatically after submitting. Show
   the new tasks sitting in the *New* column, filter by team (IT /
   Facilities / Security), and drag a card to *In Progress* to show the
   status change and SLA ring updating live.

4. **SLA Dashboard** — Show the active SLA clocks table sorted by urgency,
   and the compliance-by-team bars. Explain the on track / at risk /
   breached thresholds (66%/33% of the SLA window).

5. **Reports** — Show the weekly onboarding vs offboarding trend and the
   per-team cycle time. Click *Download CSV snapshot* to show the exportable
   rollup HR would receive.

6. **Access Control** — Close with the ACL matrix, explaining that these
   rules are enforced server-side in ServiceNow regardless of what the UI
   shows — the demo mirrors the real rule set documented in
   `docs/architecture.md`.

**If asked "is this connected to a real ServiceNow instance?"** — be upfront
that this is a front-end simulation of the design documented in
`docs/architecture.md`, built to make the workflow reviewable without
needing a live instance; the actual ServiceNow build follows the same data
model, flow, SLA and ACL design described there.
