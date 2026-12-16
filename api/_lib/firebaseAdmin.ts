import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { isAdminClaims } from './authorization.js';

export function getFirebaseAdminApp() {
  if (getApps().length) return getApp();

  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT;
  if (!projectId) {
    throw new Error('FIREBASE_PROJECT_ID must be configured for Firebase Admin.');
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const configuredKey = process.env.FIREBASE_PRIVATE_KEY;
  if (clientEmail || configuredKey) {
    if (!clientEmail || !configuredKey) {
      throw new Error('FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY must be configured together.');
    }

    const normalizedKey = configuredKey
      .trim()
      .replace(/^["']|["']$/g, '')
      .replace(/\\n/g, '\n');

    return initializeApp({
      credential: cert({
        projectId,
        clientEmail: clientEmail.trim().replace(/^["']|["']$/g, ''),
        privateKey: normalizedKey,
      }),
      projectId,
    });
  }

  // Cloud Run, Vercel, and local ADC may provide default credentials.
  return initializeApp({ projectId });
}

export async function verifyFirebaseRequest(req: any): Promise<DecodedIdToken> {
  const header = req.headers?.authorization || req.headers?.Authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(String(header));
  if (!match) {
    const error: any = new Error('A Firebase ID token is required.');
    error.statusCode = 401;
    throw error;
  }

  const app = getFirebaseAdminApp();
  try {
    return await getAuth(app).verifyIdToken(match[1], true);
  } catch (err: any) {
    const code = String(err?.code || '');
    if (code.startsWith('auth/')) {
      const error: any = new Error('The Firebase ID token is invalid or expired.');
      error.statusCode = 401;
      throw error;
    }
    console.error('[firebaseAdmin] Failed to verify Firebase ID token:', err);
    const error: any = new Error('Authentication service is temporarily unavailable.');
    error.statusCode = 500;
    throw error;
  }
}

export async function verifyAdminRequest(req: any): Promise<DecodedIdToken> {
  const decoded = await verifyFirebaseRequest(req);
  if (!isAdminClaims(decoded as DecodedIdToken & { admin?: unknown })) {
    const error: any = new Error('Admin access is required.');
    error.statusCode = 403;
    throw error;
  }
  return decoded;
}
