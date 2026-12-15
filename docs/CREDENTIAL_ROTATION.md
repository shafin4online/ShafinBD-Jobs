# Credential handling and rotation

This application uses browser-visible Firebase configuration and server-only credentials. Treat them differently.

## Server-only credentials

The server reads these variables from the hosting platform's secret store:

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_CLIENT_EMAIL`
- `FIREBASE_PRIVATE_KEY`

`.env.example` contains placeholders only; the Cloudinary and Firebase Admin credential fields are blank. Do not put production values in source files, `.env.example`, tickets, build logs, or client bundles. Prefer the hosting platform's secret manager and workload identity / Application Default Credentials for Firebase Admin where supported.

## Cloudinary rotation

1. In the Cloudinary console, use the provider-supported API-key/secret rotation flow. If the account supports overlapping keys, create the replacement first; otherwise schedule a short maintenance window.
2. Update `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` in the server hosting secret store. Keep `CLOUDINARY_CLOUD_NAME` unchanged unless the Cloudinary account itself is changing.
3. Deploy the server with the new secret values. Verify one authorized image upload and one authorized deletion through the application, then check server logs for authentication failures without logging request signatures or secrets.
4. Revoke the old key/secret in Cloudinary as soon as the replacement is confirmed. If the credential may have leaked, revoke it immediately and accept the service interruption needed to stop unauthorized use.
5. Confirm the old value is absent from the current source tree, build artifacts, CI settings, and deployment configuration. If it was committed, rotation is mandatory; removing it from the latest source alone does not make it safe.

## Firebase Admin service-account key rotation

1. Prefer a platform workload identity / Application Default Credentials setup over a long-lived service-account private key.
2. If a key is required, create a replacement key for the intended service account in Google Cloud IAM. Store the new `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` in the server secret store; preserve literal newlines or the escaped-newline format supported by `api/_lib/firebaseAdmin.ts`.
3. Deploy and verify server-side Firebase Admin operations against the intended project. Confirm the `FIREBASE_PROJECT_ID` before testing.
4. Disable and delete the previous key after successful verification. For a suspected exposure, revoke it immediately, then restore service with a replacement credential.
5. Review IAM permissions and audit logs for unexpected use. Do not include credential material in incident reports.

## Browser Firebase API key

`apiKey` in `src/lib/firebase.ts` and `public/firebase-messaging-sw.js` is browser configuration and is expected to be visible to users. It is not a Firebase Admin credential. Restrict it to the required APIs and application origins in Google Cloud, and rely on Firebase Authentication, Firestore Rules, and App Check where configured for authorization. Rotate it if abuse is observed or the Firebase project requires it; updating a public key alone does not secure Firestore data.

## After any rotation

- Verify upload/delete, Firebase Admin reads/writes, and expected health checks in the deployed environment.
- Check secret-store access and deployment logs for accidental value exposure.
- Record the credential owner, rotation date, affected environments, verification result, and old-key revocation status without recording any secret values.
- Never deploy credentials or Firestore rules as part of the answer-key migration script. Use the reviewed release process.
