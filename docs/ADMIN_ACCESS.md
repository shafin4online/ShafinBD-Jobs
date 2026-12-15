# Firebase Admin Access

Admin access is based only on the server-issued Firebase custom claim
admin=true. A profile email, local storage value, client-side passcode, or
client-created profile cannot grant admin access.

## Grant or revoke access

Run these steps from a trusted environment that has Firebase Admin credentials
for the FIREBASE_PROJECT_ID configured for this app. The operator needs the
Firebase Authentication Admin permission on that project.

Before deploying the custom-claim-only Firestore rules or server code, grant
the claim to each intended existing admin UID and confirm that account can
sign in with refreshed claims. Deploying the new rules first will remove admin
access from accounts that have not received the claim.

1. Find the intended user's Firebase Authentication UID in Firebase Console.
2. From Cloud Shell or another trusted Node environment, install the project
   dependencies and set FIREBASE_PROJECT_ID.
3. Run a dry run first:

~~~sh
   npx tsx scripts/set-admin-claim.ts --uid FIREBASE_AUTH_UID
~~~

4. Apply only after checking the UID and proposed operation:

~~~sh
   npx tsx scripts/set-admin-claim.ts --uid FIREBASE_AUTH_UID --apply
~~~

5. To revoke the claim:

~~~sh
   npx tsx scripts/set-admin-claim.ts --uid FIREBASE_AUTH_UID --revoke --apply
~~~

Granting or revoking a custom claim does not update already-issued client ID
tokens. Ask the affected user to sign out and sign in again. Revocation also
revokes refresh tokens; existing ID tokens may remain usable until expiration
for Firestore requests, so remove access promptly and monitor sensitive actions.

## Hosting configuration

Configure FIREBASE_PROJECT_ID in the server environment. For a service account
credential, configure FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY as
server-only secrets. Alternatively use the hosting provider's workload identity
or Application Default Credentials. Never put service account credentials in
browser variables or commit them to the repository.

The server API verifies Firebase ID tokens and requires the admin custom
claim. Firestore rules use the same custom claim. The claim assignment script
has a dry-run default and requires --apply to write.
