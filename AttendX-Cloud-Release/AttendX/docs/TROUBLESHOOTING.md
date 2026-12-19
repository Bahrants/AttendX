# AttendX troubleshooting

## The app opens but cannot connect to Supabase

- Check that `config.js` contains the correct project URL and public anon/publishable key.
- Confirm that the Supabase project is available.
- Check the browser developer console for the exact error.
- Do not paste a service-role key into `config.js`.

## Sign-in or password reset does not return to the app

- Confirm that the production app URL is listed in Supabase Authentication URL Configuration.
- Check that the reset link points to the current HTTPS deployment.
- Open the link in the same browser where the app is installed or normally used.
- If the issue continues, record the exact message and URL path, but never share reset tokens.

## Camera scanning does not start

- Use localhost or an HTTPS deployment; camera access is restricted on insecure origins.
- Allow camera permission in the browser.
- Close other apps that may be using the camera and reload AttendX.
- Check whether the device camera works in another trusted app.

## An offline check-in has not appeared on another device

- The check-in may still be queued locally on the original device.
- Reconnect that device and use Sync.
- Do not clear browser data or uninstall the app before pending records have synchronized.
- Review the sync result for errors before closing the register.

## A student cannot be checked in when photo verification is enabled

- Confirm that the student has a photo saved by an administrator.
- Connect the guard device to the internet and sync the roster and photo links.
- If the photo is still unavailable, do not bypass the verification step; ask an administrator to resolve the photo issue.

## A migration fails

- Read the complete SQL error before retrying.
- Confirm that the prerequisite migrations were applied in the documented order.
- Back up the project before making schema changes.
- Do not repeatedly run modified SQL against production without reviewing its effects.

When requesting support, share the error text and relevant non-sensitive steps. Remove student names, guardian details, passwords, access tokens, and private photo links.