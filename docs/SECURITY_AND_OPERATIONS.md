# Platform security and operations plan

This plan covers the proposed institutional platform. The existing Firebase release follows [its current deployment runbook](FIREBASE_DEPLOYMENT.md). Set production thresholds and costs with the pilot institution before onboarding real records.

| Risk | Control and proof |
|---|---|
| Tenant or student data exposure | Deny by default. Check tenant, role and relationship in trusted backend rules. Test unauthorized direct requests as well as the UI |
| Privilege escalation or departure | Require trusted assignment, verify privileged MFA where supported, periodically review memberships, expire delegated access and test revocation |
| Inappropriate guardian or employer access | Verify identity and relationship, record constraints, limit purpose and restrict each role to eligible records and dates |
| Grade or payment corruption | Separate creation, approval and release. Use idempotent operations, audit history, reconciliation, replay tests and exception queues |
| Sensitive support information | Restrict counselor and safeguarding notes. Audit reads where policy permits. Keep notes out of broad email and exports |
| Third-party integration failure | Authenticate callbacks, use minimum scopes, record delivery and reconcile against the source. Queue recoverable failures and alert an owner |
| Data or service loss | Back up appropriate records, test restore in an isolated target, document recoverable window and time required, and rehearse app and schema rollback |
| AI misuse | No automated high-impact decisions. Verify lawful use and provenance, compare baselines, measure error by authorized cohorts and keep a human review record |

## Release and operations

1. Separate development, staging and production accounts, data, secrets and logs. Use synthetic or approved fixtures.
2. Record candidate commit, deployment target, previous release and recovery commands. Run CI, permissions, fixture cleanup, browser and API checks.
3. Confirm authorization and spending constraints. Verify staging end to end before a production or pilot release.
4. Check uptime, failed jobs, permission anomalies and record reconciliation. A named operator owns incidents and communication.
5. Define institution-specific recovery and retention targets before pilot launch. Capture timestamps and case IDs during restore and rollback drills.
6. Verify export and offboarding before retiring any other tool. Define authority contacts for regulated submission responses and record corrections.

Map privacy rights, age rules, accommodations, retention and cross-border obligations per institution and jurisdiction. Record policy owner and review date. Use plain language for notices and minimize the data visible to each actor. [Research and standards](RESEARCH.md)
