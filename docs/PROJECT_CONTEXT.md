# EduSmart AI project context

EduSmart AI began as an engineering mini-project for an institute. The current React and Firebase application provides role-based administration, teaching, attendance/marks and advisory student insights. The expansion being planned covers one platform for schools, colleges, universities and training institutes using shared student records and configurable modules.

## Tracks and constraints

- **Existing release:** source merged and local demo verified. Firebase deployment to `edusmart-ai-c4692` is blocked by IAM. Continue with the approved no-Blaze plan. Manual demo provisioning and deployed callable workflows have separate evidence.
- **Institutional platform:** college-first pilot, then school and core operations, then university and vocational workflows, with specialist integrations later. Preserve current record access and demo behavior. Any new database, paid provider, migration or billing change requires a decision.
- **Academic information:** treat tenant, role, record relationship and permission as independent checks. Confirm institution and jurisdiction requirements before processing real learner data.
- **AI:** synthetic training provenance remains visible. Measure real-world usefulness with authorized data and supervised interventions before expanding use.

## Documentation authority

| Question | Canonical file |
|---|---|
| Who the product serves, release scope and requirements | [PRD](../prd.md) |
| Record ownership, data boundaries and stack decisions | [Architecture](../architecture.md) and [decisions](DECISIONS.md) |
| User journeys, states and UI behavior | [Design](../design.md) |
| Research findings and capability gaps | [Research](RESEARCH.md) and [feature register](FEATURE_REGISTER.csv) |
| Delivery order and work items | [Roadmap](PHASED_ROADMAP.md) and [tasks](../tasks.md) |
| Verified state and unfinished release work | [Development status](DEVELOPMENT_STATUS.md) |
| Testing, live release and recovery | [Acceptance](ACCEPTANCE_TEST_PLAN.md), [deployment](FIREBASE_DEPLOYMENT.md) and [operations](SECURITY_AND_OPERATIONS.md) |
| Existing demo procedure | [Exam checklist](EXAM_DEMO_CHECKLIST.md) and [no-billing setup](FREE_PLAN_DEMO_SETUP.md) |
| Historical findings and active defect evidence | [Audit](REPOSITORY_AUDIT.md) and [bug backlog](BUG_BACKLOG.md) |
| Exact synthetic model evaluation | [Model evaluation](../ml/EVALUATION.md) |

For behavior questions inspect the relevant code and exact test evidence. When documents disagree about scope or a binding decision, reconcile the authority files first.
