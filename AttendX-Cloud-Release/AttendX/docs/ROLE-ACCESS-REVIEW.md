# Staff role and access review

AttendX has three staff roles: administrator, director, and guard. Database row-level security is part of the access boundary; hiding a page in the interface is not sufficient security.

## Administrator

Administrators handle school setup and staff/student administration. They may manage staff accounts and student records, subject to the database policies and enabled features.

## Director

Directors review attendance, reports, and operational follow-up. They should not receive administrator-only account-management privileges.

## Guard

Guards use the attendance scanner and the roster information needed for gate check-in. They should not have access to guardian contact details or administrator functions.

## Review procedure

1. Create one test account for each role.
2. Sign in separately as each test account.
3. Confirm that the expected pages and actions are available.
4. Attempt to access restricted operations and verify that the database rejects unauthorized requests.
5. Check that staff from one school cannot read another school's records.
6. Deactivate a test staff account and verify that access is blocked after the device reconnects.
7. Repeat this review after changing database policies or staff permissions.

## Account hygiene

- Give every staff member an individual account; do not share logins.
- Share temporary passwords privately and require staff to set their own passwords.
- Remove access promptly when a staff member leaves the school.
- Never put Supabase service-role keys or other server secrets in frontend files.
- Review access to student photos and guardian contact details separately.

Keep a record of the review date, reviewer, test accounts used, and any issues found. Do not include real passwords or student personal information in that record.