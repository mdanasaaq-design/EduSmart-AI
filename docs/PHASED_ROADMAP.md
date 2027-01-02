# EduSmart AI phased roadmap

This roadmap orders the existing mini-project release and the institutional platform. The [previous demo roadmap](https://github.com/mdanasaaq-design/EduSmart-AI/blob/f2bf58bfb759990fbe5c9b4ce420707c03476144/docs/PHASED_ROADMAP.md) is the historical baseline. Track tasks in [the task register](../tasks.md) and capability evidence in [the feature register](FEATURE_REGISTER.csv).

| Phase | Deliverable and parallel work | Exit gate |
|---|---|---|
| 0 · Existing Firebase release | Resolve the IAM denial, record current Hosting and rules release IDs, deploy authorized targets and run disposable-role checks. Local demo remains available | Live revision, permissions, role flows and cleanup verified. Platform design and synthetic prototypes may proceed independently |
| 1 · College department | Confirm one pilot owner. Prototype workflows and compare persistence choices. Build identity scopes, intake/import, enrollment, timetable, session attendance, basic teaching, approved results and transcripts | Registrar-to-student journey passes with authorized fixtures. Access matrix, import replay, audited release, usability, export and restore pass |
| 2 · School and core operations | Expand institutional provisioning, guardian verification, communications, consent, student support, fees and LMS connection | A school team verifies guardian revocation and consent. Finance verifies callback replay and reconciliation. Pilot institutions confirm ownership and support |
| 3 · University and vocational | Add enrollment rules, degree audit, transfer, exams, credentials, workplace evidence and local report packs | Registrar and assessor accept representative exceptions and corrections. Confirm each authority’s interchange rules and rollback |
| 4 · Consolidation | Integrate library, campus services, HR, accounting, research and other specialist workflows. Evaluate selected AI experiments | A real institution validates parity, exports and recoverability before retiring an old tool. AI use requires a separate evidence gate |

## Working estimates

For a small engineering team with access to a pilot institution, plan 1–2 weeks for discovery and the architecture spike, then roughly 8–12 weeks for the first pilot build and acceptance. These ranges are planning estimates and exclude the wait for Firebase IAM access, procurement, institutional approval and data migration delays. Re-estimate after the workflow prototypes. Later phases need separate estimates tied to local regulations, integration access and partner availability.

## Sequencing

Complete PLAT-01 through PLAT-03 first. After the architecture review, implement one thin intake-to-results journey before broadening the screens. Use staged feature flags for each next module. Work within the approved Firebase no-billing constraint for the existing release. Each new provider or spend decision needs an explicit approval. [Decision log](DECISIONS.md)
