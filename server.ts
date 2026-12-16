import express from 'express';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import sendNotificationHandler from './api/send-notification.js';
import quizSubmitHandler from './api/quiz-submit.js';
import questionBankImportHandler from './api/question-bank/import.js';
import questionBankQuestionsHandler from './api/question-bank/questions.js';
import questionBankPracticeCheckHandler from './api/question-bank/practice-check.js';
import questionBankSeedHandler from './api/question-bank/seed.js';
import questionBankArchiveHandler from './api/question-bank/archive.js';
import questionBankArchiveReviewHandler from './api/question-bank/archive-review.js';
import questionBankAnalyticsHandler from './api/question-bank/analytics.js';
import pgQuestionBankRouter from './api/pg/question-bank.js';
import modelTestsHandler from './api/model-tests.js';

const app = express();
const PORT = Number(process.env.PORT || 3000);

// Configurable CORS for Vercel Frontend -> Self-Hosted Backend (Cloudflare Tunnel / Dedicated Server)
const ALLOWED_ORIGINS = new Set(
  String(
    process.env.ALLOWED_ORIGINS ||
      'https://www.jobs.shafinbd.com,https://jobs.shafinbd.com,http://localhost:3000,http://localhost:5173'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
);

app.use((req, res, next) => {
  const origin = String(req.headers.origin || '');
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  }
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  next();
});

// Cloudinary Configuration
const CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || '';
const CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || '';
const CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || '';
const isCloudinaryConfigured = () => Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET);

// Body parsers with large size limit for image uploads
app.use(express.json({ limit: '12mb' }));
app.use(express.urlencoded({ extended: true, limit: '12mb' }));

// Health Check API
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', cloudName: CLOUDINARY_CLOUD_NAME, cloudinaryConfigured: isCloudinaryConfigured() });
});

// Push Notification API Route (Firebase Admin FCM)
app.post('/api/send-notification', (req, res) => {
  sendNotificationHandler(req, res);
});

// Server-Authoritative Quiz Submit API Route
app.post('/api/quiz/submit', (req, res) => {
  quizSubmitHandler(req, res);
});

// Admin-only Question Bank import API
app.post('/api/question-bank/import', (req, res) => {
  questionBankImportHandler(req, res);
});

// Student-safe Question Bank reads and verified-admin CRUD.
app.all('/api/question-bank/questions', (req, res) => {
  questionBankQuestionsHandler(req, res);
});

app.post('/api/question-bank/practice-check', (req, res) => {
  questionBankPracticeCheckHandler(req, res);
});

app.post('/api/question-bank/seed', (req, res) => {
  questionBankSeedHandler(req, res);
});

app.get('/api/question-bank/archive', (req, res) => {
  questionBankArchiveHandler(req, res);
});

app.post('/api/question-bank/archive-review', (req, res) => {
  questionBankArchiveReviewHandler(req, res);
});

app.all('/api/question-bank/analytics', (req, res) => {
  questionBankAnalyticsHandler(req, res);
});

// Self-Hosted PostgreSQL Question Bank API (Firebase Auth JWT Only — zero Firestore)
app.use('/api/pg', pgQuestionBankRouter);

// Student-safe model-test reads and server-authoritative attempts.
app.all('/api/model-tests', (req, res) => {
  modelTestsHandler(req, res);
});

// Cloudinary Upload API Route
app.post('/api/cloudinary/upload', async (req, res) => {
  try {
    if (!isCloudinaryConfigured()) {
      return res.status(503).json({ error: 'Cloudinary upload is not configured.' });
    }
    const { file, folder = 'shafinbd_jobs' } = req.body || {};
    if (!file) {
      return res.status(400).json({ error: 'Missing file payload' });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const format = 'webp';

    // Parameters to sign with SHA-1
    const paramsToSign: Record<string, any> = {
      folder,
      format,
      timestamp,
    };

    // Build SHA-1 signature string
    const sortedString = Object.keys(paramsToSign)
      .sort()
      .map((k) => `${k}=${paramsToSign[k]}`)
      .join('&');

    const stringToSign = sortedString + CLOUDINARY_API_SECRET;
    const signature = crypto.createHash('sha1').update(stringToSign).digest('hex');

    // Send request to Cloudinary API
    const formData = new URLSearchParams();
    formData.append('file', file);
    formData.append('api_key', CLOUDINARY_API_KEY);
    formData.append('timestamp', timestamp.toString());
    formData.append('folder', folder);
    formData.append('format', format);
    formData.append('signature', signature);

    const cloudinaryUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;
    const cRes = await fetch(cloudinaryUrl, {
      method: 'POST',
      body: formData,
    });

    const cData = await cRes.json();
    if (!cRes.ok) {
      console.error('Cloudinary upload response error:', cData);
      return res.status(cRes.status).json({ error: cData.error?.message || 'Upload to Cloudinary failed' });
    }

    // Format secure WebP URL with auto quality optimization
    let secureUrl = cData.secure_url;
    if (secureUrl && !secureUrl.includes('/f_')) {
      secureUrl = secureUrl.replace('/upload/', '/upload/f_webp,q_auto/');
    }

    res.json({
      secure_url: secureUrl,
      public_id: cData.public_id,
      format: cData.format,
      bytes: cData.bytes,
      width: cData.width,
      height: cData.height,
    });
  } catch (error: any) {
    console.error('Server Cloudinary Upload Error:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// Cloudinary Auto-Delete (Destroy) API Route
app.post('/api/cloudinary/delete', async (req, res) => {
  try {
    if (!isCloudinaryConfigured()) {
      return res.status(503).json({ error: 'Cloudinary delete is not configured.' });
    }
    const { public_id } = req.body || {};
    if (!public_id) {
      return res.status(400).json({ error: 'Missing public_id' });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const paramsToSign = {
      public_id,
      timestamp,
    };

    const sortedString = Object.keys(paramsToSign)
      .sort()
      .map((k) => `${k}=${paramsToSign[k]}`)
      .join('&');

    const stringToSign = sortedString + CLOUDINARY_API_SECRET;
    const signature = crypto.createHash('sha1').update(stringToSign).digest('hex');

    const formData = new URLSearchParams();
    formData.append('public_id', public_id);
    formData.append('api_key', CLOUDINARY_API_KEY);
    formData.append('timestamp', timestamp.toString());
    formData.append('signature', signature);

    const destroyUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/destroy`;
    const cRes = await fetch(destroyUrl, {
      method: 'POST',
      body: formData,
    });

    const cData = await cRes.json();
    console.log(`Cloudinary destroy result [${public_id}]:`, cData);
    res.json(cData);
  } catch (error: any) {
    console.error('Server Cloudinary Delete Error:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
