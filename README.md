ATTENDX — CLOUD-READY RELEASE

Start here: open SETUP.md. This release uses Supabase for shared authentication and data, IndexedDB for offline check-ins, and an optional Resend-powered Supabase Edge Function for director email reports.

Quick local run on Windows:
1. Install Node.js LTS.
2. Configure config.js with your Supabase project URL and anon/public key.
3. Complete the database and admin setup in SETUP.md.
4. Double-click run.bat.
5. Open http://localhost:4173.

There are no demo credentials. Create your school's first admin account in Supabase as described in SETUP.md. Do not place a service_role key in config.js. Do not use real student information until the school approves the system and security setup.

Features: role-based access, student directory, QR cards, QR camera/manual check-in, offline attendance queue, cloud sync, reports, CSV export, and director email workflow after explicit attendance closure.

In-app staff creation is available to admins after completing section 8 of SETUP.md and deploying the create-staff-user Edge Function. Parents and students do not have accounts; the login is for school staff only.
