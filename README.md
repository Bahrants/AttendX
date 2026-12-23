ATTENDX — CLOUD-READY RELEASE

Start here: open `AttendX/SETUP.md`. This release uses Supabase for shared authentication and data, IndexedDB for offline check-ins, and an optional Resend-powered Supabase Edge Function for director email reports.

## Quick local run on Windows

1. Install Node.js LTS.
2. Configure `AttendX/config.js` with your Supabase project URL and anon/public key.
3. Complete the database and admin setup in `AttendX/SETUP.md`.
4. Double-click `AttendX/run.bat`.
5. Open http://localhost:4173.

There are no demo credentials. Create your school's first admin account in Supabase as described in `AttendX/SETUP.md`. Do not place a `service_role` key in `config.js`. Do not use real student information until the school approves the system and security setup.

## Main features

- Role-based access for school staff.
- Student directory and printable QR cards.
- QR camera and manual attendance check-in.
- Offline attendance queue with cloud sync.
- Attendance reports and CSV export.
- Director email workflow after explicit attendance closure.

In-app staff creation is available to admins after completing section 8 of `AttendX/SETUP.md` and deploying the `create-staff-user` Edge Function. Parents and students do not have accounts; login is for school staff only.

## Repository map

| Path | Purpose |
| --- | --- |
| `AttendX/app.js` | Main application logic |
| `AttendX/index.html` | Application page and interface structure |
| `AttendX/styles.css` | Layout, themes, and responsive styling |
| `AttendX/qr.js` | QR-related functionality |
| `AttendX/server.js` | Local development server |
| `AttendX/config.js` | Public Supabase project configuration |
| `AttendX/supabase/` | Database schema, migrations, and Edge Functions |
| `AttendX/SETUP.md` | Installation and deployment instructions |

## Before deploying

- Follow the setup guide and apply the required database migrations.
- Keep private keys and service-role credentials out of browser files and Git.
- Test staff permissions and school data access with separate test accounts.
- Test offline check-ins and later synchronization before using the system at school.
- Use test records until the school has approved production use and its data-handling process.

For setup details and troubleshooting, see `AttendX/SETUP.md`.
