# EduSmart AI — Development Status

- **Status updated:** 2027-01-01
- **Repository:** `mdanasaaq-design/EduSmart-AI`, candidate branch `codex/exam-demo-p0`
- **Audit baseline:** `facd99297139a4e891ee461e3a674751d7bf24f0`
- **Candidate base:** `48b79435b0807ea534bfbf03b35fdf081d4673e3`
- **Firebase project:** `edusmart-ai-c4692`
- **Hosting URL:** https://edusmart-ai-c4692.web.app

## Current overall status

The private exam demo is ready for local rehearsal. `npm run seed:exam` prepares four disposable accounts and a linked cohort in the Auth and Firestore emulators. Attendance and marks are scoped to the selected student's enrollment and subject before inference. Each new insight records the scope and model version, and the student view pairs it with its recommendation. Analytics provides a text readout of saved prediction counts.

The P0 exam demo candidate restores the locked frontend setup and changes teacher history to load the selected student's records by authorized subject and enrollment. The previous class/subject-only queries were denied even for assigned teachers. The emulator permits teachers to read valid historical records after enrollment completion and requires an active enrollment for teacher writes. Assignment creation commits the assignment and class access together. Concurrent removals recalculate access inside a transaction.

Synthetic seed and cleanup controls are restricted to local emulator mode. Seeding preserves existing fixtures and rejects collisions with untagged records, and cleanup removes only tagged fixtures. The approved Spark account setup remains manual. Production sign-in, rules, indexes and source parity remain pending. The candidate has no release approval.

## Verification evidence

- Baseline failure: [GitHub Actions run 39129726551](https://github.com/mdanasaaq-design/EduSmart-AI/actions/runs/39129726551) on the candidate base failed ESLint after the emulator and model checks passed.
- Candidate checks: clean `npm ci`, `npm run lint`, `npm run build`, `npm run test:rules` (25 Firestore emulator tests), 20 Node contract/helper tests, and 4 Python ML tests. Local checks used Node.js 24.22.3, Java 21, and Python 3.12.14. CI is configured for Node.js 22, Java 21 and Python 3.12.
- [Initial candidate run 53146351744](https://github.com/mdanasaaq-design/EduSmart-AI/actions/runs/53146351744) passed on the review branch. See [PR #2 checks](https://github.com/mdanasaaq-design/EduSmart-AI/pull/2/checks) for the latest candidate.
- Headless Chromium with local Auth and Firestore emulators passed the three-role rehearsal with synthetic fixtures. The admin assigned a teacher through the UI. The teacher saved attendance, retained a mark after a denied write to a withdrawn enrollment, retried successfully after reactivation, and saw saved history after reload. Prediction and recommendation persisted. The linked student saw both values and the insight. A second student signed in and saw none of those records. The packaged fixture command ran twice, the analytics summary matched the saved count, and the student and analytics views fit a 390px viewport. The analytics dashboard button showed a keyboard focus outline.
- Firestore regression coverage includes the teacher screen query, denied cross-role reads, completed and withdrawn enrollment behavior, assignment removal concurrency, and repeatable synthetic data operations.
- The Vite and WebSocket dependency updates removed the critical-rated findings from `npm audit --omit=dev --package-lock-only`. Four high-rated entries remain in the Firebase dependency chain for the Node gRPC implementation. The browser build selects Firestore's web entry point and serves static files. Reassess those findings before a Firebase SDK migration or a Node server release.
- The build still reports a Firebase chunk larger than 500 kB. The owner’s Windows checkout and live Firebase configuration need separate verification.

## Implemented in source (not equivalent to verified)

- React + Vite frontend and role-aware navigation.
- Firebase email/password authentication and password reset UI.
- First-admin registration callable and managed-user provisioning callable source.
- Admin-profile recovery callable source.
- Branch/program/year/class/section management.
- Student/enrollment and teacher/subject/assignment screens.
- Attendance/marks workflows.
- Browser-side Random Forest inference, prediction persistence and rule-based recommendations.
- Analytics and role workspaces.
- Firestore rules, index definitions and emulator tests.
- Firebase Hosting and GitHub Actions configuration.
- Project requirements, architecture, design, context and deployment documentation.

## High-priority findings

### 1. Firebase no-Blaze constraint
The current project plan must not assume Cloud Functions can be deployed. The first-admin, admin-profile recovery and managed-user flows depend on callables. Do not recommend a billing upgrade as the default. For the immediate demo, use the existing manually provisioned admin and, if required, manually provision teacher/student Auth accounts plus matching Firestore profiles through Firebase Console. Keep role assignment trusted and rules restrictive. Mark automated callable flows blocked unless the project owner changes the constraint.

### 2. ML class semantics
A deeper source review indicates the current numeric mapping is internally consistent: low score/poor indicators map to numeric class 2 / High risk; middle scores map to 1 / Medium; high scores/strong indicators map to 0 / Low risk. Metadata order `Low, Medium, High` and leaf indices align with that encoding. The earlier audit's claim of a reversed mapping was incorrect. Add deterministic regression tests; do not change the mapping without test evidence.

### 3. Model artifact mismatch
The model artifacts now contain 40 trees and are byte-identical. On the pinned synthetic holdout, scikit-learn probability averaging scored 86.25% (207/240), while the browser's per-tree majority vote scored 87.08% (209/240). Both measure agreement with formula-generated labels only and do not establish real-world performance. The browser vote-share rounding correction is covered by a fixed 23/40 → 58% regression case. Teacher roster queries batch the assigned classes. The candidate scopes academic history separately by student enrollment and subject.

### 4. Deployment/source parity
A previous local pull was blocked by a local modification to `frontend/src/services/authService.js`; a Hosting deployment then succeeded from the existing checkout. Newer source changes existed on GitHub. The current live site's source parity is unknown. Preserve local changes and verify the exact revision before any future release.

### 5. Academic input and enrollment integrity
The academic-record screen previously guessed the missed-assessment count from the number of saved marks, which did not represent the feature's meaning. The current implementation replaces this with an explicit validated integer input from 0 to 7, matching the synthetic training domain. Parser boundary tests passed in CI. Enrollment creation/update and student current-class pointers are grouped into Firestore write batches; deactivation/deletion reconciles current pointers atomically. Student deletion is blocked when enrollment history, academic records or an Auth UID is linked. Policy tests, ESLint and build pass, but the enrollment and deletion UI flows have not been tested against live Firebase data.

### 6. Historical bundle size
Fresh CI build in run [39118541428](https://github.com/mdanasaaq-design/EduSmart-AI/actions/runs/39118541428): main JS 238.17 kB (75.09 kB gzip), Analytics 360.71 kB (104.50 kB gzip), Firebase 560.38 kB (166.16 kB gzip). Route-level lazy loading substantially reduces the main entry chunk, but Vite still warns because the Firebase chunk exceeds 500 kB. Further splitting is a P2 optimization; do not hide the warning.

## Firebase deployment state

- Hosting: a previous local deployment was reported successful on 2026-10-17; current source parity and live UI are unverified.
- Cloud Functions: source exists; deployment is blocked by the current Spark/no-Blaze constraint unless project constraints change.
- Firestore rules: source exists; current deployed rules have not been independently verified in this audit.
- Firestore indexes: source definitions exist; live deployment/index readiness has not been verified.
- Firebase web config: historically had a mismatched API key; verify current live configuration against the registered Web App without exposing secrets.

Hosting, Functions, rules and indexes are separate targets. Never infer their status from a successful frontend build or Hosting message.

## Required next phases

1. **Source synchronization and CI recovery:** verify the P0 branch in GitHub Actions and preserve the owner’s local changes before syncing.
2. **No-billing demo readiness:** verify the existing admin and manually provision safe demo roles if needed; document blocked callable flows.
3. **ML correctness:** retain the tested class mapping, synchronized artifacts, and visible input scope and version.
4. **Academic workflow:** verify structure, enrollment, assignments, attendance, marks, prediction, recommendation and analytics.
5. **Security acceptance:** test role boundaries and teacher assignment/enrollment scope.
6. **UI/UX polish:** loading/error/empty states, responsive/accessibility review, then bundle optimization.
7. **Authorized release verification:** build/deploy only with explicit approval and independently verify each Firebase target.
8. **Report/PPT/demo sign-off:** use only verified screenshots, metrics and feature claims.

See:
- [Repository Audit](REPOSITORY_AUDIT.md)
- [Bug Backlog](BUG_BACKLOG.md)
- [Phased Roadmap](PHASED_ROADMAP.md)
- [Acceptance Test Plan](ACCEPTANCE_TEST_PLAN.md)
- [Architecture and Product Decisions](DECISIONS.md)
- [Exam Demo Checklist](EXAM_DEMO_CHECKLIST.md)

## Development status rules

- **Implemented** means source exists.
- **Tested** means a relevant test ran and passed on a recorded revision.
- **Deployed** means the specific target was deployed successfully.
- **Verified** means the live/browser acceptance test passed.
- **Blocked** means a known constraint prevents the intended path.
- Never label the entire project complete while any critical acceptance gate is failing or unverified.
