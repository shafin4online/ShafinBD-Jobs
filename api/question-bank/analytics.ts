import { Timestamp, getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp, verifyFirebaseRequest } from '../_lib/firebaseAdmin.js';
import { isValidQuestionId } from '../_lib/questionBank.js';

const VALID_REASONS = new Set([
  'wrong_answer',
  'typo',
  'wrong_topic',
  'missing_explanation',
  'duplicate',
  'other',
]);

export default async function questionBankAnalyticsHandler(req: any, res: any) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  try {
    getFirebaseAdminApp();
    const db = getFirestore();

    if (req.method === 'GET') {
      const params = new URLSearchParams(String(req.url || '').split('?')[1] || '');
      const questionId = params.get('questionId') || '';
      if (!isValidQuestionId(questionId)) {
        return res.status(400).json({ success: false, error: 'Valid questionId is required.' });
      }
      const statsSnap = await db.collection('questionStats').doc(questionId).get();
      const data = statsSnap.exists ? statsSnap.data() || {} : {};
      const optionCounts = {
        A: Number(data.optionCounts?.A || 0),
        B: Number(data.optionCounts?.B || 0),
        C: Number(data.optionCounts?.C || 0),
        D: Number(data.optionCounts?.D || 0),
        E: Number(data.optionCounts?.E || 0),
      };
      return res.json({
        success: true,
        stats: {
          questionId,
          totalRespondents: Number(data.totalRespondents || 0),
          correctCount: Number(data.correctCount || 0),
          wrongCount: Number(data.wrongCount || 0),
          unansweredCount: Number(data.unansweredCount || 0),
          optionCounts,
        },
      });
    }

    // POST actions require signed-in user
    const user = await verifyFirebaseRequest(req);
    const body = req.body || {};
    const action = String(body.action || '');

    if (action === 'report') {
      const questionId = String(body.questionId || '');
      const reason = String(body.reason || 'other');
      const details = String(body.details || '').trim().slice(0, 1500);

      if (!isValidQuestionId(questionId)) {
        return res.status(400).json({ success: false, error: 'Valid questionId is required.' });
      }
      if (!VALID_REASONS.has(reason)) {
        return res.status(400).json({ success: false, error: 'Invalid report reason.' });
      }

      const reportRef = db.collection('questionReports').doc();
      await reportRef.set({
        id: reportRef.id,
        questionId,
        userId: user.uid,
        reason,
        details,
        status: 'open',
        createdAt: Timestamp.now(),
      });
      return res.status(201).json({ success: true, reportId: reportRef.id });
    }

    if (action === 'save_note') {
      const questionId = String(body.questionId || '');
      const noteText = String(body.noteText || '').trim().slice(0, 2000);
      if (!isValidQuestionId(questionId)) {
        return res.status(400).json({ success: false, error: 'Valid questionId is required.' });
      }
      const noteRef = db.collection('users').doc(user.uid).collection('questionNotes').doc(questionId);
      if (!noteText) {
        await noteRef.delete();
        return res.json({ success: true, deleted: true });
      }
      await noteRef.set({
        questionId,
        noteText,
        updatedAt: Timestamp.now(),
      });
      return res.json({ success: true, noteText });
    }

    if (action === 'get_notes') {
      const rawIds: unknown[] = Array.isArray(body.questionIds) ? body.questionIds : [];
      const ids = [...new Set(rawIds.map(String).filter((id) => isValidQuestionId(id)))].slice(0, 100);
      if (ids.length === 0) return res.json({ success: true, notes: {} });
      const docs = await Promise.all(
        ids.map((id) => db.collection('users').doc(user.uid).collection('questionNotes').doc(id).get())
      );
      const notes: Record<string, string> = {};
      for (const docSnap of docs) {
        if (docSnap.exists) {
          const text = String(docSnap.data()?.noteText || '');
          if (text) notes[docSnap.id] = text;
        }
      }
      return res.json({ success: true, notes });
    }

    return res.status(400).json({ success: false, error: 'Unsupported analytics action.' });
  } catch (error: any) {
    const statusCode = Number(error?.statusCode) || 500;
    if (statusCode >= 500) console.error('[api/question-bank/analytics] Server error:', error);
    return res.status(statusCode).json({
      success: false,
      error: statusCode >= 500 ? 'Analytics service is temporarily unavailable.' : error.message,
    });
  }
}
