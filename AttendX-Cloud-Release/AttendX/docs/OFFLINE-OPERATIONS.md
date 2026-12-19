# Offline attendance operations

AttendX stores queued check-ins locally in the browser using IndexedDB and uploads them when the device reconnects.

## Before the school day

1. Sign in while connected to the internet.
2. Open the student directory and allow it to load.
3. Use Sync while online so the device has the latest roster.
4. If photo verification is enabled, confirm that student photos are available on the device.
5. Check that the device is registered and ready for the guard.

A device that has never signed in or loaded its roster online should not be relied on for offline check-in.

## During an outage

- Continue using the attendance scanner if the roster is available locally.
- Keep the browser data and app installation intact.
- Do not clear site data, browser storage, or uninstall the app while scans are pending.
- Tell the director that the device is offline and its attendance records are not yet in the cloud.

## After connectivity returns

1. Open AttendX on the affected device.
2. Use Sync and wait for it to finish.
3. Check for any reported synchronization errors.
4. Have the director or administrator review the device status and attendance records.

## Closing the register

A report based on synchronized records may be incomplete while any guard device has pending scans. The director or administrator must verify that all registered devices have synchronized before closing the day. The app cannot independently confirm that an offline device elsewhere has no unsent records.

If two devices record the same student while disconnected, the database uniqueness rule prevents duplicate attendance rows when they later synchronize. Review any rejected duplicate result rather than assuming both scans were accepted.