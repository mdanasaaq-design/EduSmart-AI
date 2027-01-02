# EduSmart AI development status

Updated 2 January 2027. This page records evidence. Proposed scope and sequencing are in the [PRD](../prd.md) and [roadmap](PHASED_ROADMAP.md).

| Workstream | State | Evidence and limitation |
|---|---|---|
| Mini-project source | Merged | PR [#2](https://github.com/mdanasaaq-design/EduSmart-AI/pull/2), main commit `f2bf58bfb759990fbe5c9b4ce420707c03476144` |
| Automated checks | Verified on the baseline | [Main CI](https://github.com/mdanasaaq-design/EduSmart-AI/actions/runs/53281029715) passed. Baseline includes Firestore rules, browser inference, helper tests, model checks, lint and build |
| Browser workflow | Verified locally with synthetic data | Admin assignment, teacher attendance/marks and prediction, stale enrollment denial and retry, student visibility and isolation, analytics and selected mobile/keyboard checks. The demo package was checked from a fresh extraction |
| Hosting candidate | Built for the existing Firebase project | Public app settings used in the candidate. Production release approval was provided earlier. The current IAM gate still blocks publishing the candidate |
| Firebase authorization | Blocked | [Preflight](https://github.com/mdanasaaq-design/EduSmart-AI/actions/runs/53287671810) shows Google issued a token but denied effective permissions for Firebase project access, Hosting, Firestore rules and indexes, and disposable-user verification |
| Live acceptance | Pending | At the last check the public site served an older model. Deployment and sign-in, permissions and workflow checks for all three live roles remain pending |
| Callable account provisioning | Source exists; live availability unverified | Current no-Blaze constraint remains binding. Follow the [demo setup](FREE_PLAN_DEMO_SETUP.md) |
| Global platform | Plan merged | [PR #3](https://github.com/mdanasaaq-design/EduSmart-AI/pull/3) sets the first college pilot and later expansion. The pilot uses synthetic data while institutional ownership, data approval and persistence decisions are pending |
| Roster import | Tested locally on the implementation branch | One-section CSV preview, valid atomic writes, rollback on conflict, duplicate-safe retry and preserved account linkage. The current Firebase app remains the persistence baseline. This work does not complete the public admissions or registrar pilot |

## Pilot workflow increment

Class Timetable now supports one-date session publication, conflicting teacher/room/section checks, cancellation history, an enrollment-scoped attendance register, auditable corrections and session-linked text coursework. This uses the existing Firebase emulator workflow and synthetic fixtures. Production deployment remains deferred at the user's request. Grade Approval lets an administrator review saved marks and release versioned academic results. A linked learner can read or print the result, and corrections preserve previous versions. Public admissions, institution-specific transcript policies, export/restore and institutional sign-off remain separate work.

## Next actions

- **Existing release:** REL-01 verifies the account receiving IAM grants is the deployment identity. Then run the permissions preflight and REL-02. See the [runbook](FIREBASE_DEPLOYMENT.md).
- **Platform:** Select the real pilot department and record authorized data and operational contacts in PLAT-01. Use the CSV prototype to validate intake and continue the architecture and workflow review. See the [task tracker](../tasks.md).

## Future verification ledger

Record date, exact candidate commit, branch/PR and CI checkout identity, checks run, evidence links, limitations, approved scope, deployed version, prior rollback identifiers, and live result. Keep publication status separate from local or staging browser evidence. [Acceptance cases](ACCEPTANCE_TEST_PLAN.md)
