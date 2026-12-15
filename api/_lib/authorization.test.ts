import test from 'node:test';
import assert from 'node:assert/strict';
import { isAdminClaims } from './authorization.ts';

test('only a trusted Firebase admin claim authorizes', () => {
  assert.equal(isAdminClaims({ admin: true }), true);
});

test('verified email or client-supplied passcode does not authorize', () => {
  assert.equal(isAdminClaims({ admin: false, email_verified: true } as any), false);
  assert.equal(isAdminClaims({ passcode: 'correct' } as any), false);
  assert.equal(isAdminClaims({ admin: 'true' }), false);
});
