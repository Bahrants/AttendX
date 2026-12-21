# Security Policy

## Protecting student information

AttendX is intended to handle school attendance records and student information. Treat all real student data as confidential.

- Do not publish student names, photos, QR codes, attendance records, guardian details, or school account information in GitHub issues, discussions, screenshots, or logs.
- Never commit Supabase service-role keys, access tokens, passwords, private keys, or production configuration files.
- Keep browser-side configuration limited to the public Supabase anon key. Enforce access control with Supabase Row Level Security and trusted server-side functions.
- Use fictional test records when reporting bugs or demonstrating the app.
- Before using AttendX with real students, have the school review the deployment, database permissions, storage policies, backups, and applicable privacy requirements.

## Reporting a vulnerability

Please do not open a public issue for a security vulnerability.

Report it privately to the repository owner through the GitHub profile at https://github.com/Bahrants. Include a clear description, the affected component, and safe reproduction steps. Do not include real student data or working secrets in the report.

Please allow time for the issue to be reviewed and fixed before sharing details publicly.
