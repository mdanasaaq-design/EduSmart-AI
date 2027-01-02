# EduSmart AI — System Architecture

## 1. Architecture overview

EduSmart AI is a React single-page application backed by Firebase. The browser handles interface rendering and model inference; Firebase provides identity, persistent records, trusted account-provisioning functions, and hosting.

```text
Browser
  └── React + Vite application
      ├── Firebase Authentication (identity)
      ├── Cloud Firestore (profiles and academic records)
      ├── Callable Cloud Functions (trusted account provisioning)
      └── Browser-side Random Forest inference (exported model.json)

Python training workflow
  └── synthetic data → preprocessing/training → compact model export
      └── frontend/public/model.json
```

## 2. Technology stack

- **Frontend:** React, Vite, Tailwind CSS, Recharts, Lucide React
- **Identity and data:** Firebase Authentication, Cloud Firestore
- **Trusted backend operations:** Firebase Cloud Functions using the Admin SDK
- **Hosting:** Firebase Hosting with SPA fallback to `index.html`
- **ML training:** Python, Pandas, NumPy, Scikit-learn
- **Development:** VS Code, Git, GitHub

## 3. Authentication and role provisioning

### First administrator

The public landing page provides **Create Admin** and **Sign In**. Create Admin is a one-time setup flow that submits institution and administrator details to the callable `registerInstitutionAdmin` function. The function validates the request, creates the Firebase Authentication account, assigns trusted custom claims, and writes the initial administrator and institution profiles. The frontend then signs in the administrator.

This flow requires the deployed function, correct Firebase client configuration, and consistent project IDs. Existing Authentication accounts are independent of Firestore documents: deleting a `users/{uid}` document does not delete the Auth account.

### Managed users

The administrator provisions teacher and student accounts through the managed-user flow. The callable `createManagedUser` verifies the caller's administrator profile, restricts assignable roles to teacher/student, creates the account/profile, and returns the password setup link. If the Firestore admin profile is missing but the original Authentication account retains the server-issued `role=admin` and `institutionId=primary` claims, `restoreAdminProfile` can recreate only that same UID's profile. The shared sign-in page then routes users based on the role stored in the trusted Firestore profile.

### Authorization

- Firebase Authentication establishes identity.
- `users/{uid}` stores the application profile and role.
- `teacherClassAccess/{teacherUid}__{classId}` is a denormalized scope record used by Firestore rules to allow teachers to read only student/enrollment records for assigned classes.
- Custom claims are set by trusted server-side code; they are not user-editable.
- Firestore Security Rules protect data operations.
- Client-side role checks are navigation controls only, not the security boundary.

## 4. Repository structure

```text
EduSmart-AI/
├── frontend/             # React/Vite app and browser model
├── functions/             # Trusted Firebase callable functions
├── ml/                    # Training and evaluation
├── docs/                  # Setup, project context and status
├── firebase/              # Firestore Security Rules
├── tests/                 # Rule and workflow tests
├── README.md
├── architecture.md
├── design.md
├── prd.md
├── rules.md
├── tasks.md
└── memory.md
```

## 5. Main Firestore collections

- `users`, `institutions`
- `branches`, `programs`, `academicYears`, `classes`, `sections`
- `students`, `teachers`, `subjects`, `enrollments`, `teacherAssignments`
- `attendance`, `assessments`, `marks`, `predictions`, `recommendations`

Academic relationship: Student → Enrollment → Academic Year / Class / Section. Saving an enrollment also stores the student's current class/section/year IDs for teacher-scoped student queries. Student-linked academic records carry identity and scope fields used by rules to restrict access. Composite indexes for marks and attendance queries are defined in `firebase/firestore.indexes.json`.

## 6. Academic-record and ML flow

1. An authorized user records attendance and assessment marks.
2. The application averages saved attendance and marks for the selected student, enrollment and subject. It measures mark change from first to last saved mark and takes the missed-assessment count explicitly from the teacher or admin.
3. The exported Random Forest model predicts Low, Medium, or High risk in the browser.
4. The application persists the prediction and a separate rule-based recommendation.
5. Analytics summarizes saved records.

The model was trained on synthetic/demo data. Tree-vote fraction shown as confidence is not a calibrated probability; output is advisory and must not be used as the sole basis for consequential decisions.

## 7. Deployment boundaries

- Hosting deploys the built frontend from `frontend/dist`.
- Cloud Functions are deployed separately from Hosting.
- Firestore rules are deployed separately and must be reviewed before publication.
- GitHub Actions checks do not by themselves prove that live Hosting, Functions, or rules match the repository.

## 8. Architectural principles

- Keep the implementation appropriate to an academic prototype.
- Prefer Firebase-native services over unnecessary infrastructure.
- Never expose credentials or commit `frontend/.env.local`.
- Treat Firestore rules as mandatory authorization controls.
- Distinguish implemented, tested, and planned features in documentation.

## 9. Proposed platform architecture

Sections 1–8 describe the existing Firebase application. This section describes the candidate platform design. The technology decision is gated by [PLAT-03](tasks.md#foundation-and-college-pilot).

Keep a modular React application with shared navigation, a work inbox and explicit service interfaces. Separate records by domain so that a new module can be adopted without copying student profiles. Preserve existing working screens and reproduce their authorization and persistence behavior before any migration.

| Domain | Authoritative record | Boundary |
|---|---|---|
| Identity | Person, institution membership, role grant, delegated relationship | Authentication provider authenticates. Domain rules decide record access |
| Registrar | Institution, campus, academic term, program version, offering and enrollment | Admissions hands off an accepted application. The registrar creates the academic relationship |
| Learning and exams | Session, attendance, submission, draft assessment, published result | Registrar consumes approved results. Connected LMS may own course content and provisional scores |
| Credentials | Issued transcript or credential snapshot and revocation history | Verification exposes approved claims only |
| Support and communications | Scoped support case, consent, notice and delivery status | Sensitive cases use narrower access than academic records |
| Finance | Student charge or invoice reference, payment and settlement status | Payment provider controls funds. Accounting owns posted books |
| Vocational | Placement, employer relationship, evidence, competency and assessor decision | Supervisor provides scoped evidence. An authorized assessor publishes the outcome |
| Integrations and reporting | External reference mappings, reconciliation and authorized export snapshots | Source records stay with domain owners. Reporting uses controlled derived data |

### Identity, data and consistency

Use stable institution, campus, person, membership, enrollment and offering identifiers. A person can have multiple institution memberships and roles. Authorization checks the active role, organization, relationship to the record and action. A human-readable identifier is scoped to the institution or external authority that issues it.

Version program rules, grading, academic periods and transcripts. Keep corrections auditable instead of overwriting published history. Treat attendance days as local dates and delivery events as timestamps. Ensure repeat operations produce a single logical enrollment, grade publication or finance event. Every import supports dry run, duplicate detection, a safe retry and reconciliation.

### Persistence evaluation and migration

Start with the current Firebase stack for the demo and prototypes. Compare tenant-aware Firestore with a relational design on representative query limits, cross-entity transactions, isolation, reporting and cost. Use synthetic two-tenant fixtures and an intake-to-transcript scenario. The outcome may retain Firestore. A migration needs a recorded decision, tested field mappings, source/target counts, integrity checks, replay, cutover owner and rollback.

### Integrations and delivery

Use supported APIs and minimum permissions, with safe retries, verified webhook authenticity where applicable, idempotency keys and an operator-visible reconciliation queue. Choose exchanges by use case, such as OneRoster for rosters, LTI for learning tools, QTI for items and Open Badges or CLR for credentials. Staging uses separate credentials and authorized test data. The [operations plan](docs/SECURITY_AND_OPERATIONS.md) owns privacy, monitoring, recovery and release safeguards.

### Pilot timetable, attendance and coursework

The admin timetable writes the date's conflict map and one class session in a Firestore transaction. Room, teacher and section conflicts are serialized per local date; cancellation releases the slot without deleting the session. Timetable reads use an authenticated teacher's UID or an authoritative student enrollment with matching class, year and section.

Each session has one attendance entry per enrollment, with a revision check and immutable change entries in the same commit. Coursework lives under its session, with one submission per enrollment. The assigned teacher can read and return feedback while learners can read and edit only their own unreviewed responses. The scoped role and link checks are enforced by Firestore.

Grade publication uses an enrollment-scoped sequence and immutable result versions. A publication transaction verifies source marks and checks the expected revision before committing the next version. The administrator chooses final saved percentages, and subsequent source mark edits leave approved copies intact. The learner can read only results linked to their enrollment. The printable academic result is the pilot output. Institutional transcript policies and external credential issuance are later acceptance work.
