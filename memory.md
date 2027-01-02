# EduSmart AI handoff

## Starting point

The merged mini-project baseline is `f2bf58bfb759990fbe5c9b4ce420707c03476144`. Use the [verified local exam flow](docs/EXAM_DEMO_CHECKLIST.md) with emulated accounts. The target live site still needs the release IAM gate and role acceptance. See [development status](docs/DEVELOPMENT_STATUS.md) for exact evidence.

## Next work

- Planning change first. Run PLAT-01 when implementation begins. Confirm one college pilot, the registrar-to-transcript workflow, institutional contacts and safe data boundaries. [Tasks](tasks.md)
- Release work in parallel. Resolve REL-01 and run the approved Firebase preflight and release only when the target and rollback are verified. [Deployment](docs/FIREBASE_DEPLOYMENT.md)

## Preserve

The current stack and no-Blaze Firebase constraint; teacher scope and student isolation; synthetic-only claims for the existing model; data and Git history; the distinction among plans, tested code, and live behavior.

[Project context](docs/PROJECT_CONTEXT.md) holds the documentation map. Keep outcomes and links in the canonical files instead of reproducing the roadmap here.
