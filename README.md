# AttendX — Cloud-ready school attendance

AttendX is a school staff attendance system with QR check-in, offline queuing, cloud synchronization, reporting, and role-based access.

## Setup

**Start with the [installation and configuration guide](AttendX-Cloud-Release/AttendX/SETUP.md).** It covers Supabase setup, database migrations, the first administrator account, and deployment.

## Quick local run (Windows)

1. Install Node.js LTS.
2. Open `AttendX-Cloud-Release/AttendX/config.js` and configure your Supabase project URL and public anon/publishable key.
3. Complete the database and administrator setup in the [setup guide](AttendX-Cloud-Release/AttendX/SETUP.md).
4. Run `AttendX-Cloud-Release/AttendX/run.bat`.
5. Open http://localhost:4173.

There are no demo credentials. Create your school's first admin account as described in the setup guide. **Never put a Supabase `service_role` key in browser-facing configuration.** Do not use real student information until the school approves the system and its security setup.

## Features

- Role-based access for administrators, directors, and guards
- Student directory and QR cards
- QR camera/manual check-in
- Offline attendance queue and cloud synchronization
- Attendance reports and CSV export
- Director email workflow after explicit attendance closure

In-app staff creation is available to admins after completing the relevant setup steps and deploying the `create-staff-user` Supabase Edge Function. Parents and students do not have accounts; login is for school staff only.

## Documentation

- [Installation and configuration](AttendX-Cloud-Release/AttendX/SETUP.md)
- [Deployment checklist](AttendX-Cloud-Release/AttendX/docs/DEPLOYMENT-CHECKLIST.md)
- [Offline operations](AttendX-Cloud-Release/AttendX/docs/OFFLINE-OPERATIONS.md)
- [Staff role and access review](AttendX-Cloud-Release/AttendX/docs/ROLE-ACCESS-REVIEW.md)
- [Troubleshooting](AttendX-Cloud-Release/AttendX/docs/TROUBLESHOOTING.md)
- [Release test plan](AttendX-Cloud-Release/AttendX/docs/RELEASE-TEST-PLAN.md)
