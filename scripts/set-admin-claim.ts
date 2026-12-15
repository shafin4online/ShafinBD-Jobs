import { getAuth } from 'firebase-admin/auth';
import { getFirebaseAdminApp } from '../api/_lib/firebaseAdmin.ts';

function readArguments(args: string[]) {
  const uidIndex = args.indexOf('--uid');
  const uid = uidIndex >= 0 ? args[uidIndex + 1] : '';
  const apply = args.includes('--apply');
  const revoke = args.includes('--revoke');

  if (!uid || uid.startsWith('--') || (revoke && !apply)) {
    throw new Error(
      'Usage: npx tsx scripts/set-admin-claim.ts --uid <firebase-auth-uid> [--apply] [--revoke --apply]',
    );
  }

  return { uid, apply, revoke };
}

async function main() {
  const { uid, apply, revoke } = readArguments(process.argv.slice(2));
  const auth = getAuth(getFirebaseAdminApp());
  const user = await auth.getUser(uid);

  if (user.disabled) {
    throw new Error('The selected Firebase Auth user is disabled.');
  }

  const nextClaims = { ...(user.customClaims || {}) };
  if (revoke) {
    delete nextClaims.admin;
  } else {
    nextClaims.admin = true;
  }

  console.log(
    JSON.stringify(
      {
        mode: apply ? (revoke ? 'revoke' : 'grant') : 'dry-run',
        uid,
        currentlyAdmin: user.customClaims?.admin === true,
        willBeAdmin: nextClaims.admin === true,
        applied: false,
      },
      null,
      2,
    ),
  );

  if (!apply) return;

  await auth.setCustomUserClaims(uid, Object.keys(nextClaims).length ? nextClaims : null);
  if (revoke) {
    await auth.revokeRefreshTokens(uid);
  }

  console.log(JSON.stringify({ uid, applied: true, admin: !revoke }));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Unable to update Firebase admin claim.');
  process.exitCode = 1;
});
