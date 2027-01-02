# EduSmart AI Frontend

> This guide covers the existing frontend. The [platform PRD](../prd.md) and [design proposal](../design.md) describe the next phase. See the [emulator rehearsal](../docs/FREE_PLAN_DEMO_SETUP.md#local-emulator-rehearsal) for disposable local accounts.

React + Vite single-page application for the EduSmart AI educational institute management prototype.

## Responsibilities

- Landing page with **Create Admin** and **Sign In**.
- Shared email/password sign-in and role-aware navigation.
- Admin, teacher, and student workspaces.
- Institute structure, people, enrollment, assignment, attendance, and marks workflows.
- Browser-side inference using the exported model at `public/model.json`.
- Firebase-backed persistence and role-aware data access.

## Local development

From this directory:

```bash
npm ci
```

Create `.env.local` with these Firebase Web App settings:

```dotenv
VITE_FIREBASE_API_KEY=your_firebase_web_api_key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_web_app_id
```

Use the exact values from Firebase Console → Project settings → General → Your apps. These client settings are compiled into the frontend; never put service-account credentials or private keys here. Do not commit `.env.local`.

Run the development server:

```bash
npm run dev
```

Validate before deploying:

```bash
npm run lint
npm run build
```

## Authentication dependencies

Create Admin and managed-user provisioning rely on callable Firebase Cloud Functions. Hosting the frontend alone does not deploy those functions. The Firebase project, function region, Authentication provider, Firestore rules and frontend environment values must agree.

See [Firebase deployment guide](../docs/FIREBASE_DEPLOYMENT.md) and [project context](../docs/PROJECT_CONTEXT.md).

## Prototype limitation

The risk model is trained on synthetic data and is for demonstration only. Its output must not be treated as a validated real-world academic decision.

## College pilot roster import

In the administrator workspace, open **Students & Enrollments** and choose **Import a roster**. Download the template, choose an active year, class and section, and load a UTF-8 CSV with `admission_number`, `name` and optional `email`. One file supports up to 100 students for a single section. Review the preview and submit. Correct row errors before retrying.

The batch creates academic records atomically. Matching profiles can be enrolled without changing their linked account. Existing matching enrollments are counted separately and conflicting placements require manual review. Configure student sign-in separately through an authorized account workflow. Rehearse with the local emulator and synthetic data while institutional approval and access controls are pending.

## College pilot timetable, attendance and coursework

Sign in as the local demo administrator, open **Class Timetable**, and select a date. Publish a session for an existing teacher assignment and class section. Times use the institution's local schedule. The pilot refuses overlaps for the same teacher, section or room. Cancellation preserves the session and frees the slot.

Sign in as the assigned teacher and open the session register. Select and save each learner's status. A correction records the previous and new status and who made the change. Publish a text assignment in the same workspace. A linked learner in the section can open the session, submit a text response, and read returned feedback. A teacher can reload the register and coursework between sign-ins. The register is separate from the earlier percentage-based demo records and synthetic risk model.

## Approval and printable results

After an assigned teacher saves marks through **Attendance & Marks**, open **Grade Approval** as an administrator. Select a linked enrollment, choose the final saved mark for each subject, then approve and publish. The learner finds the released version in **Published Results** and can print it or save a PDF with the browser. Corrections require a reason and create a new version. The record reflects manual approval of saved percentages in this pilot.
