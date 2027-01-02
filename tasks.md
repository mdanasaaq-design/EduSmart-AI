# EduSmart AI task tracker

This file tracks planned execution. The [feature register](docs/FEATURE_REGISTER.csv) maps all 87 reviewed capabilities to a phase, delivery choice and example acceptance check. Exact release and test evidence belongs in [development status](docs/DEVELOPMENT_STATUS.md).

## Existing release

| ID | Status | Owner role | Outcome and evidence |
|---|---|---|---|
| REL-01 | Blocked on Google IAM | Project owner and release engineer | Match the deployment credential to the granted principal and obtain successful project, Hosting, rules, index and disposable-account preflight |
| REL-02 | Pending REL-01 | Release engineer | Record rollback, deploy approved targets from the intended commit, then prove live admin, teacher and student workflows and remove disposable data |

## Foundation and college pilot

| ID | Stage and dependency | Owner role | Acceptance |
|---|---|---|---|
| PLAT-01 | Ready after plan review | Product owner with registrar/instructor | Select a department, document current steps, define allowed pilot data, and name operational and QA owners |
| PLAT-02 | After PLAT-01 | Product/design | Prototype intake-to-grade release, guardian restriction and vocational evidence with synthetic records. Record misunderstandings and revise workflows |
| PLAT-03 | After PLAT-01 | Engineering and security | Compare current Firestore with a relational option on two-tenant isolation, transactions, reports, migration and cost. Record proposed choice and review it before changing persistence |
| PLAT-04 | After PLAT-02/03 | Engineering and QA | Establish stable identifiers, policy scopes, feature flags, audit events, synthetic fixtures, negative access tests, monitoring and environment boundaries |
| PLAT-05 | CSV slice locally tested; broader intake follows PLAT-04 | Registrar and engineering | Release catalog/intake and idempotent enrollment import, with a preview, duplicate reconciliation and receipt per successful operation |
| PLAT-06 | Local timetable slice implemented | Registrar and engineering | Publish offerings, timetable and role-linked rosters, rejecting conflicts and retaining historical schedules |
| PLAT-07 | Local register and text coursework slices implemented | Teaching lead and engineering | Save session attendance and corrections, accept assignments and feedback, and prevent duplicate submissions during retry |
| PLAT-08 | Versioned result approval and printable record implemented locally | Registrar and engineering | Review and publish grades, issue a versioned transcript, and preserve an auditable correction workflow |
| PLAT-09 | After PLAT-08 | QA and institutional owner | Walk through intake to transcript across roles. Demonstrate permission denials, mobile/keyboard, exports, restore and support handoff. Record exact candidate evidence |
| PLAT-10 | After PLAT-09 | Product and pilot owner | Compare staff work against the baseline, triage defects, then decide school expansion and real-data onboarding |

## Expansion workstreams

| ID | Phase | Outcome and gate |
|---|---|---|
| PLAT-20 | 2 | Prove tenant and scope boundaries with a second institution before enabling self-service organization creation |
| PLAT-21 | 2 | Verify guardian identity, restricted relationships, notice delivery and consent handling. Record authorization and revocation tests |
| PLAT-22 | 2 | Pilot support queue, school cases and accessible service requests. Test sensitive record isolation |
| PLAT-23 | 2 | Connect hosted payments and an LMS via supported APIs. Prove callback replay, reconciliation, roster changes and grade-import scope |
| PLAT-30 | 3 | Deliver prerequisite evaluation, transfers, degree audit and exam workflows. Registrar signs off on exception cases |
| PLAT-31 | 3 | Add work placement and competency assessment. Supervisor and assessor verify scoped signatures, corrections and audit trail |
| PLAT-32 | 3 | Publish verifiable credentials and an authorized regulatory export. Prove versioning, corrections and recipient validation |
| PLAT-40 | 4 | Integrate campus, finance, HR and research services against a record-ownership map and staged migration checklist |
| PLAT-41 | 4 | Test advisory AI and adaptive learning against simpler baselines and agreed outcomes. Expand only after independent evaluation |
| PLAT-42 | 4 | Run a parallel replacement trial and verify export, security, operations cost and rollback before decommission decisions |

A task closes with its implementation reference, test evidence and known limitations. Approved plans, completed code, deployed builds and verified live workflows are separate states.
