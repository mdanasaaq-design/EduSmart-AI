# EduSmart AI product requirements

## Product and audience

EduSmart AI will give schools, colleges, universities and training institutes one place to run the learner journey. The existing mini-project is the verified local baseline. The expanded product starts with one college department, then adds school, university and vocational workflows as those workflows pass institutional pilots. See the [research](docs/RESEARCH.md) and [87-capability register](docs/FEATURE_REGISTER.csv) for the evidence and detailed gaps.

## User outcomes

| User | Outcome |
|---|---|
| Applicant and learner | Apply once, see enrollment and class information, submit work, view released results and request records |
| Registrar and campus administrator | Import cohorts, review applications, register learners, manage corrections and issue approved records |
| Instructor | See assigned rosters, record attendance, assess work, review changes and submit grades for release |
| Guardian | See permitted information, respond to notices and manage consents for a verified relationship |
| Counselor and safeguarding officer | Review assigned cases, coordinate support and preserve restricted notes |
| Finance officer | Follow student balances, reconcile payments and review exceptions |
| Assessor and employer supervisor | Submit scoped evidence, verify hours and record competency decisions |
| Leadership, auditors and regulators | Access approved indicators, trace changes and receive validated exports |

## First release

The first release is a pilot for one college department with one named operational owner. Preserve current admin, teacher and student flows. A registrar imports a cohort or converts an accepted application into a student and enrollment. Staff publish a timetable. A teacher marks attendance by session, assigns basic work, records marks and submits grades. A registrar releases grades and issues a basic transcript. Students can access their own grades, see pending states and request a correction. Staff can export the authorized data and recover from a failed import.

Required limits for the pilot include online-first usage, controlled invitations, one currency and an institution-selected grade scheme. Use synthetic data until there is institutional authorization and an agreed data-handling plan. A pilot with real data requires tenant access tests, a restore exercise and a named support owner. Existing local demo and pilot release checks are separate.

| Requirement | Acceptance signal |
|---|---|
| R1 · Registrar intake and enrollment | An invalid import identifies affected rows. A retried valid import creates one enrollment, linked to the intended student and cohort |
| R2 · Timetable and roster | Published offerings show up for the right teacher and student. Time and known room conflicts are reported before publication |
| R3 · Attendance | Every roll-up can be traced to dated sessions and authorized corrections |
| R4 · Assignments and marks | A student can submit work. An assigned teacher can return feedback, and a denied or interrupted write retains the draft |
| R5 · Publication and transcript | Draft grades remain restricted. An approved result persists across sign-ins and can be traced from the transcript to its issued version |
| R6 · Security and operations | Cross-tenant, unassigned-teacher, unrelated-student and role-escalation attempts are denied. Restore and authorized export preserve record identities |
| R7 · Usability | A keyboard user can finish core workflows. Forms give accessible error and success feedback, and key screens work at mobile widths |

## Product surface by phase

| Domain | First pilot | Expansion |
|---|---|---|
| Identity and platform | Scoped roles, audit trail, institutions and campuses in the data design, export and recovery | Federation, delegated access, guardian scope, regional configuration and offline learning |
| Admissions and registrar | Catalog, applications or import, enrollment, course registration, results and basic transcript | Decisions at scale, prerequisites, waitlists, transfer, degree audit, public verification and credentials |
| Instruction and scheduling | Timetable, sessions, assignments, attendance, basic gradebook | Rubrics, item banks, learning tools, conflict optimization, accommodations and study pathways |
| Family and support | Correction request and basic staff follow-up | Guardian access, notices, consent, appointments, safeguarding and individual support |
| Finance | Preserve an optional fee handoff from confirmed enrollment | Fee schedules, hosted payments, sponsor approvals, settlement and accounting connectors |
| Vocational and career | Validate concepts with a synthetic workflow | Employer scope, workplace hours, competencies, prior learning, placements and coaching packages |
| Campus, research and reporting | Authorized academic exports | Library, housing, transport, assets, careers, research and regulator connectors |
| AI | Existing advisory demo and transparent feature provenance | Human-reviewed trial of rule-based and model-based signals. Adaptive learning and tutoring require a later evaluation |

## Institution profiles

- **School:** daily rolls, guardians, custody restrictions, family consent, safeguarding and age-appropriate access.
- **College:** terms, cohorts, course registrations, grades, transcripts and placements.
- **University:** departments, electives, credit transfer, graduation, research and institution-specific reporting.
- **Vocational or coaching:** rolling cohorts, packages, employer evidence, workshop capacity, competency assessment and short credentials.

## Measures and decision gates

Before pilot onboarding, record current task times, re-entry, correction levels and support load. Review whether staff complete intake to transcript without duplicate entry, unauthorized access or lost records. Require zero unexplained import discrepancies and zero known cross-role or cross-tenant exposure in acceptance. Compare program administration and learning outcomes separately. Keep the current Firebase plan and repository stack until an explicit architecture or spending decision changes them. [Roadmap](docs/PHASED_ROADMAP.md) · [Acceptance tests](docs/ACCEPTANCE_TEST_PLAN.md)
