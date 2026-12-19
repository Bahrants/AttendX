# AttendX

**A QR-based school attendance system built for staff workflows and unreliable internet connections.**

AttendX helps school staff record student attendance, keep check-ins queued while offline, and synchronize records when connectivity returns.

> **Project status:** Active development. Review the setup and security documentation before using this with real student data.

## What it does

- **QR check-in:** Staff can scan student QR cards or use the supported manual check-in flow.
- **Offline-first attendance:** Attendance can be queued locally and synchronized when the connection is available.
- **Staff roles:** Separate access for administrators, directors, and guards.
- **Student directory:** Manage student records and QR cards.
- **Reporting:** Attendance reports and CSV export.
- **School workflows:** Director email workflow after attendance is explicitly closed.

## Built with

- HTML, CSS, and JavaScript
- Supabase Auth and PostgreSQL
- IndexedDB for local attendance storage
- Netlify-compatible static hosting

## Quick start

1. Install Node.js LTS.
2. Open `AttendX-Cloud-Release/AttendX/config.js` and add your Supabase project URL and public anon/publishable key.
3. Follow the [setup guide](AttendX-Cloud-Release/AttendX/SETUP.md) to configure the database, migrations, and first administrator.
4. On Windows, run `AttendX-Cloud-Release/AttendX/run.bat`.
5. Open http://localhost:4173.

There are no shared demo credentials. Create the first school administrator using the setup guide.

## Documentation

| Guide | What it covers |
| --- | --- |
| [Setup](AttendX-Cloud-Release/AttendX/SETUP.md) | Supabase configuration, database setup, first admin, and deployment |
| [Deployment checklist](AttendX-Cloud-Release/AttendX/docs/DEPLOYMENT-CHECKLIST.md) | Pre-deployment checks |
| [Offline operations](AttendX-Cloud-Release/AttendX/docs/OFFLINE-OPERATIONS.md) | Working with queued attendance and synchronization |
| [Role access review](AttendX-Cloud-Release/AttendX/docs/ROLE-ACCESS-REVIEW.md) | Staff roles and access boundaries |
| [Troubleshooting](AttendX-Cloud-Release/AttendX/docs/TROUBLESHOOTING.md) | Common setup and runtime issues |
| [Release test plan](AttendX-Cloud-Release/AttendX/docs/RELEASE-TEST-PLAN.md) | Manual checks before a release |

## Security notes

- Never put a Supabase `service_role` key in browser-facing files.
- Configure and test Row Level Security before deployment.
- Do not enter real student information until the school has approved the system and its privacy/security arrangements.
- In-app staff creation requires the `create-staff-user` Supabase Edge Function to be deployed.
- Parents and students do not have accounts; the app is for school staff.

## Contributing

Bug reports and practical improvement ideas are welcome. If you find an issue, open a GitHub issue with:
- What you expected to happen
- What actually happened
- Steps to reproduce the problem
- Browser/device details, with private student information removed

For code changes, open a pull request describing the problem and how you tested the fix.

---

Built as an independent school technology project.
