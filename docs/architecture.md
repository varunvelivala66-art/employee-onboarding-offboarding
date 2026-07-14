# ServiceNow Implementation — Architecture & Design

This document describes how the Employee Onboarding & Offboarding automation
is built in ServiceNow. The front-end in this repo simulates the same data
model and behavior so the workflow can be reviewed without a live instance.

## 1. Data model

| Table | Purpose |
|---|---|
| `sc_cat_item` | Two catalog items: **New Employee Onboarding**, **Employee Offboarding** |
| `sc_request` | Parent request record created on submission (`REQ` number) |
| `sc_req_item` | Requested item — links the request to the catalog item and variables |
| `sc_task` | One fulfilment task per team per request (`SCTASK` number) — the unit the IT/Facilities/Security agents work from |
| `sla` / `contract_sla` | SLA definitions attached to `sc_task`, scoped by catalog item and team |
| `sys_user_group` | Assignment groups: IT Ops, Facilities, Security, HR Shared Services |

Numbering: `REQ` for the parent request, `SCTASK` for individual catalog
tasks — matching ServiceNow's default catalog numbering scheme, so requests
and their child tasks stay traceable in reporting.

## 2. Service Catalog design

Each catalog item collects variables via a **variable set**, grouped into
sections (Employee details, Role & location, Fulfilment checklist, Notes).
Key variables:

- `employee_name`, `employee_id` (reference to `sys_user` where available)
- `department` (choice list, drives default assignment group for some tasks)
- `manager` (reference field, used for approval routing)
- `effective_date` (date — the trigger date for offboarding tasks)
- `location` (choice list, drives which Facilities team picks up the task)
- `fulfilment_checklist` (checkbox list — lets the requester skip a step,
  e.g. no hardware to recover for a remote contractor)

A **catalog client script** hides/shows the hardware-recovery task option
based on the `location` and `department` combination, and a **UI policy**
makes `effective_date` mandatory for offboarding items only.

## 3. Flow Designer — request-to-close flow

Trigger: `sc_req_item` created for either catalog item.

```
[Catalog request submitted]
        │
        ▼
[Create sc_task per selected checklist item]
        │            (one branch per team: IT / Facilities / Security / HR)
        ▼
[Assign to team's assignment group, apply SLA definition]
        │
        ▼
[Notify assignment group — new task in queue]
        │
        ▼
   ┌─── In Progress ───┐
   │                    │
   ▼                    ▼
[SLA breach timer]   [Agent completes task]
   │                    │
   ▼                    ▼
[Escalate to team   [Mark sc_task Closed Complete]
 lead + HR dashboard]        │
                             ▼
                  [All sibling tasks closed?]
                     │ yes            │ no
                     ▼                ▼
        [Close parent sc_request]  [Wait]
                     │
                     ▼
        [Notify HR + update dashboard]
```

Approval gate: offboarding requests above a configurable risk tier (e.g.
department = Finance/Engineering with data access) require **Approver**
sign-off before the Security task can be closed — modeled as a Flow
Designer approval step with a 1-business-day timer of its own.

## 4. SLA definitions

| Catalog item | Task-level SLA | Business schedule | Escalation |
|---|---|---|---|
| Onboarding | 3 business days per task | Mon–Fri, 9am–6pm local | At 66% elapsed: notify assignee. At breach: notify team lead + flag on HR dashboard |
| Offboarding | 1 business day per task | Mon–Fri, 9am–6pm local | At 50% elapsed: notify assignee. At breach: notify team lead + Security lead, flag as high-priority on HR dashboard |

SLA definitions are conditioned on `sc_task.assignment_group` and the parent
catalog item, so onboarding and offboarding tasks — even for the same
team — run against different clocks. This mirrors the `slaHours` field
per task in `app.js` (`ONBOARD = 72h`, `OFFBOARD = 24h`).

## 5. Access control (ACL)

ACLs are enforced at the table and field level, independent of any UI:

- **`sc_task` write access** — scoped ACL script checks
  `gs.getUser().isMemberOf(current.assignment_group)`, so an IT agent can
  update IT tasks but not Facilities or Security tasks on the same request.
- **`sc_request` read access** — the requester (HR) can read requests they
  raised; other roles get read access only to their own team's tasks, not
  the full request, unless granted the `hr_admin` role.
- **Approval and closure** — a separate ACL restricts the *Approve* UI
  action to the `approver_l1` role, checked against the request's
  department-derived approval matrix.

See the Access Control view in the demo (`index.html` → *Access Control*)
for the full capability matrix by role.

## 6. Dashboards & reporting

Two audiences, two views:

- **Operational (Task Board + SLA Dashboard)** — built for IT/Facilities/
  Security agents and team leads: kanban-style task board, live SLA
  countdown, breach list sorted by urgency.
- **Governance (Reports)** — built for HR: weekly onboarding/offboarding
  volume trend, per-team average cycle time, and an exportable compliance
  snapshot, mirroring a ServiceNow Performance Analytics dashboard and a
  scheduled report emailed weekly to HR leadership.

## 7. Process analysis — what this replaces

Before this project, onboarding/offboarding ran as an email thread + shared
spreadsheet: HR emailed IT, Facilities and Security separately, tracked
completion by asking each team to reply, and had no single view of where a
given employee's setup or exit stood. Failure modes observed:

- Tasks fell through the cracks when an email thread went stale.
- No SLA meant "urgent" offboarding (e.g. involuntary exits) got the same
  priority as routine onboarding.
- HR had no way to report compliance without manually chasing each team.

The catalog + flow + SLA + dashboard combination directly targets each of
these: single system of record, enforced timers, and self-service reporting.
