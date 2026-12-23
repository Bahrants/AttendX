# Contributing to AttendX

Thanks for helping improve AttendX, a school attendance app designed for staff workflows and unreliable internet connections.

## Development setup

1. Read [the setup guide](AttendX/SETUP.md) before changing the application.
2. Use a supported Node.js LTS release for the local development server.
3. Configure only the public Supabase URL and anon key in `AttendX/config.js`.
4. Never commit service-role keys, passwords, access tokens, private student records, or real attendance exports.
5. Use fictional test students and staff accounts during development.

## Suggested workflow

1. Create or switch to a feature branch based on the repository's agreed team workflow.
2. Keep each change focused and describe the reason for it in the commit message.
3. Check the affected screens at desktop and mobile widths.
4. Test the relevant staff role and confirm that users cannot access another school's data.
5. If a change affects attendance, test both online check-in and offline queue synchronization.
6. Update the setup guide or other documentation when behavior or configuration changes.

## Testing checklist

Before considering a change ready, check the applicable items:

- [ ] The app starts locally using the documented setup.
- [ ] The page remains usable on a narrow mobile screen.
- [ ] Navigation and controls work with the intended staff role.
- [ ] Attendance actions handle duplicate or invalid scans safely.
- [ ] Offline actions remain queued and synchronize when connectivity returns.
- [ ] Reports contain the expected test data and no unrelated school data.
- [ ] No secrets or real student information were added to the change.

Not every change affects every item. Record which relevant checks were completed in the pull request or commit description.

## Security and student privacy

Please do not open issues containing real student names, photos, QR codes, contact details, credentials, or school records. Replace sensitive values with fictional examples before sharing logs or screenshots.

Report suspected vulnerabilities privately to the repository maintainers rather than publishing exploit details in an issue. Never put Supabase service-role credentials in client-side files; browser code must use only the intended public configuration and rely on database policies for access control.

## Documentation

- [Project overview](README.md)
- [Installation and deployment](AttendX/SETUP.md)
- [Security policy](SECURITY.md)
