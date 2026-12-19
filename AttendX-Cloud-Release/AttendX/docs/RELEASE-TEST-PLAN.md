# AttendX release smoke test plan

Run this checklist on a test school with fictional student and staff records after deploying a new release.

## Basic access

- [ ] App loads over HTTPS.
- [ ] Sign-in and sign-out work.
- [ ] Administrator, director, and guard accounts see their expected pages.
- [ ] Restricted actions are denied for roles that should not have access.

## Student records and scanning

- [ ] Administrator can add a fictional student.
- [ ] Student appears in the directory after refresh.
- [ ] QR card can be displayed or printed.
- [ ] Guard can scan a valid QR code.
- [ ] Unknown or invalid QR codes are rejected.
- [ ] A second check-in for the same student and day is rejected.
- [ ] If photo verification is enabled, a matching photo is required before check-in.

## Offline and synchronization

- [ ] Load the roster while online.
- [ ] Disconnect the test device from the network.
- [ ] Queue a test check-in.
- [ ] Reconnect and sync.
- [ ] Confirm the record appears in the cloud and on another authorized device.
- [ ] Confirm the director can identify whether devices still need synchronization.

## Reports and dates

- [ ] Attendance history displays the expected date.
- [ ] Ethiopian-calendar display is checked against a trusted calendar reference.
- [ ] CSV export contains the expected fictional test records.
- [ ] Print preview is readable.
- [ ] Director email workflow is tested with a non-production recipient.
- [ ] A report is not treated as final until all guard devices have synchronized.

## Regression and evidence

- [ ] Test on a desktop browser.
- [ ] Test on an Android phone.
- [ ] Check mobile navigation and dialogs.
- [ ] Check browser console for errors.
- [ ] Record the release version, test date, tester, and failed cases.

Never run this test with real student data unless the school has approved the test and its data-handling procedure.