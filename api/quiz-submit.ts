import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getFirebaseAdminApp, verifyFirebaseRequest } from './_lib/firebaseAdmin.js';
import { resolveAnswerKey } from './_lib/questionBank.js';

/**
 * Server-Authoritative Quiz Submit Handler
 * - Validates authentication
 * - Reads immutable question snapshots from subcollection
 * - Validates timer and server deadlines
 * - Evaluates score and negative marking strictly on server
 * - Enforces submit idempotency
 * - Enforces answer-level state-transition idempotent progress counters
 */
export default async function quizSubmitHandler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const decodedUser = await verifyFirebaseRequest(req);
    getFirebaseAdminApp();
    const { userId: requestedUserId, attemptId, answers: submittedAnswers = {}, markedQuestionIds: submittedMarkedIds = [], durationSeconds = 0 } = req.body || {};
    const userId = decodedUser.uid;

    if (!requestedUserId || !attemptId) {
      return res.status(400).json({ error: 'userId and attemptId are required' });
    }
    if (String(requestedUserId) !== userId) {
      return res.status(403).json({ error: 'The quiz attempt belongs to another account.' });
    }

    const db = getFirestore();
    const attemptRef = db.collection('users').doc(userId).collection('quizAttempts').doc(attemptId);
    const attemptSnap = await attemptRef.get();

    if (!attemptSnap.exists) {
      return res.status(404).json({ error: 'Quiz attempt not found' });
    }

    const attemptData: any = attemptSnap.data();
    if (attemptData.userId !== userId) {
      return res.status(403).json({ error: 'The quiz attempt belongs to another account.' });
    }

    // 2. Fetch Snapshotted Questions from Subcollection
    const questionsSubcoll = attemptRef.collection('questions');
    const questionsSnap = await questionsSubcoll.orderBy('order', 'asc').get();

    let questionSnapshots: any[] = [];
    if (!questionsSnap.empty) {
      questionSnapshots = questionsSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
    } else if (Array.isArray(attemptData.questionsSnapshot) && attemptData.questionsSnapshot.length > 0) {
      // Fallback if legacy document
      questionSnapshots = attemptData.questionsSnapshot;
    }

    if (questionSnapshots.length === 0) {
      return res.status(400).json({ error: 'No question snapshots found for this quiz attempt' });
    }

    // 1. Idempotency Check: in_progress -> completed is a one-time valid transition
    if (attemptData.status === 'completed' || attemptData.status === 'timed-out') {
      console.log(`[IDEMPOTENT] Quiz attempt ${attemptId} already submitted. Returning existing result.`);
      return res.json({
        success: true,
        isIdempotent: true,
        attempt: { id: attemptSnap.id, ...attemptData },
        questions: questionSnapshots,
        correctAnswers: attemptData.correctAnswers || 0,
        wrongAnswers: attemptData.wrongAnswers || 0,
        skippedAnswers: attemptData.skippedAnswers || 0,
        score: attemptData.score || 0,
        percentage: attemptData.percentage || 0,
      });
    }
    if (attemptData.status !== 'in-progress') {
      return res.status(409).json({ error: 'This quiz attempt is no longer in progress.' });
    }

    const questionIds = new Set(questionSnapshots.map((question) => String(question.id)));
    if (!submittedAnswers || typeof submittedAnswers !== 'object' || Array.isArray(submittedAnswers) || !Array.isArray(submittedMarkedIds)) {
      return res.status(400).json({ error: 'Answers or marked question list is invalid.' });
    }
    const answers: Record<string, { selectedAnswer: string | null; timeSpentSeconds: number }> = {};
    for (const [questionId, rawAnswer] of Object.entries(submittedAnswers as Record<string, any>)) {
      if (!questionIds.has(questionId) || !rawAnswer || typeof rawAnswer !== 'object') {
        return res.status(400).json({ error: 'Answer contains an unknown question.' });
      }
      const selectedAnswer = rawAnswer.selectedAnswer === null || rawAnswer.selectedAnswer === undefined
        ? null
        : String(rawAnswer.selectedAnswer);
      if (selectedAnswer !== null && !['A', 'B', 'C', 'D'].includes(selectedAnswer)) {
        return res.status(400).json({ error: 'Selected answer must be A, B, C, D, or blank.' });
      }
      const timeSpentSeconds = Number(rawAnswer.timeSpentSeconds || 0);
      if (!Number.isFinite(timeSpentSeconds) || timeSpentSeconds < 0) {
        return res.status(400).json({ error: 'Question time must be a non-negative number.' });
      }
      answers[questionId] = { selectedAnswer, timeSpentSeconds: Math.min(Math.floor(timeSpentSeconds), 86400) };
    }
    const markedQuestionIds = [...new Set(submittedMarkedIds.map(String))];
    if (markedQuestionIds.length > questionIds.size || markedQuestionIds.some((id) => !questionIds.has(id))) {
      return res.status(400).json({ error: 'Marked question list contains an unknown question.' });
    }
    const requestedDuration = Number(durationSeconds);
    if (!Number.isFinite(requestedDuration) || requestedDuration < 0) {
      return res.status(400).json({ error: 'Quiz duration must be a non-negative number.' });
    }

    // 3. Server Timer & Deadline Verification
    const serverNow = Date.now();
    const startedAtMs = attemptData.startedAt?.toMillis
      ? attemptData.startedAt.toMillis()
      : (attemptData.startedAt?.seconds ? attemptData.startedAt.seconds * 1000 : serverNow);

    const timeLimitSeconds = attemptData.durationSeconds || 0;
    let finalStatus: 'completed' | 'timed-out' = 'completed';

    if (timeLimitSeconds > 0) {
      // 30 seconds network buffer
      const maxAllowedMs = (timeLimitSeconds + 30) * 1000;
      if (serverNow - startedAtMs > maxAllowedMs) {
        finalStatus = 'timed-out';
      }
    }

    const actualTimeTakenSeconds = timeLimitSeconds > 0
      ? Math.min(timeLimitSeconds, Math.floor((serverNow - startedAtMs) / 1000))
      : Math.min(86400, Math.floor(requestedDuration));

    // 4. Server-Authoritative Score & Accuracy Calculation
    const negativeMarkingPerWrong = attemptData.negativeMarkingPerWrong || 0;
    let correctCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;

    const evaluatedAnswers: Record<string, any> = {};
    const subjectDeltaMap: Record<string, { viewed: number; answered: number; correct: number }> = {};

    // 5. Answer-level Idempotent Progress delta calculation
    // Read previous question progress documents to inspect state transition
    const userCol = db.collection('users').doc(userId);
    const qProgressCol = userCol.collection('questionProgress');

    const evaluatedSnapshots: any[] = [];

    for (const q of questionSnapshots) {
      const userAnsObj = answers[q.id];
      const selectedAnswer = userAnsObj?.selectedAnswer || null;
      const timeSpent = userAnsObj?.timeSpentSeconds || 0;

      // Always score from the trusted master document. Never trust answer keys
      // copied into a client-created quiz snapshot.
      let masterData: any;
      let privateAnswerData: any;
      try {
        const [masterQDoc, answerKeyDoc] = await Promise.all([
          db.collection('questions').doc(q.id).get(),
          db.collection('questionAnswerKeys').doc(q.id).get(),
        ]);
        if (!masterQDoc.exists) {
          return res.status(409).json({ error: 'A quiz question is missing its trusted source record. Rebuild the question bank and retry.' });
        }
        masterData = masterQDoc.data();
        privateAnswerData = answerKeyDoc.exists ? answerKeyDoc.data() : undefined;
      } catch (fetchErr) {
        console.warn('Could not fetch a trusted quiz question record:', fetchErr);
        return res.status(503).json({ error: 'Trusted quiz answer data is temporarily unavailable.' });
      }
      const trustedAnswer = resolveAnswerKey(privateAnswerData, masterData);
      if (!trustedAnswer) {
        return res.status(409).json({ error: 'A quiz question has no valid trusted answer key. Correct the question record before retrying.' });
      }
      const trueCorrectAnswer = trustedAnswer.correctAnswer;
      const trueExplanation = trustedAnswer.explanation;

      let isCorrect = false;
      if (selectedAnswer && trueCorrectAnswer) {
        isCorrect = selectedAnswer === trueCorrectAnswer;
        if (isCorrect) {
          correctCount += 1;
        } else {
          wrongCount += 1;
        }
      } else if (selectedAnswer) {
        wrongCount += 1;
      } else {
        skippedCount += 1;
      }

      evaluatedAnswers[q.id] = {
        selectedAnswer,
        isCorrect,
        timeSpentSeconds: timeSpent,
      };

      evaluatedSnapshots.push({
        ...q,
        correctAnswer: trueCorrectAnswer,
        explanation: trueExplanation,
      });

      // State Transition Delta Check
      const prevProgressDoc = await qProgressCol.doc(q.id).get();
      const prevData = prevProgressDoc.exists ? prevProgressDoc.data() : null;

      const wasViewed = prevData?.viewed === true;
      const wasAnswered = prevData?.answered === true;
      const wasCorrect = prevData?.isCorrect === true;

      const nowAnswered = selectedAnswer !== null;
      const nowCorrect = isCorrect;

      const viewedDelta = wasViewed ? 0 : 1;
      let answeredDelta = 0;
      let correctDelta = 0;

      if (!wasAnswered && nowAnswered) {
        answeredDelta = 1;
      }

      if (!wasCorrect && nowCorrect) {
        correctDelta = 1;
      } else if (wasCorrect && !nowCorrect && wasAnswered) {
        correctDelta = -1;
      }

      if (q.subjectId) {
        if (!subjectDeltaMap[q.subjectId]) {
          subjectDeltaMap[q.subjectId] = { viewed: 0, answered: 0, correct: 0 };
        }
        subjectDeltaMap[q.subjectId].viewed += viewedDelta;
        subjectDeltaMap[q.subjectId].answered += answeredDelta;
        subjectDeltaMap[q.subjectId].correct += correctDelta;
      }
    }

    const answeredCount = correctCount + wrongCount;
    const rawScore = correctCount - (wrongCount * negativeMarkingPerWrong);
    const score = Math.max(0, parseFloat(rawScore.toFixed(2)));
    const percentage = questionSnapshots.length > 0
      ? Math.round((correctCount / questionSnapshots.length) * 100)
      : 0;

    // Commit the attempt state and all aggregate writes atomically so concurrent
    // submissions can only apply score/progress counters once.
    let alreadySubmittedData: any = null;
    await db.runTransaction(async (transaction) => {
      const latestAttemptSnap = await transaction.get(attemptRef);
      if (!latestAttemptSnap.exists) {
        throw Object.assign(new Error('Quiz attempt not found.'), { statusCode: 404 });
      }
      const latestAttemptData: any = latestAttemptSnap.data();
      if (latestAttemptData.status === 'completed' || latestAttemptData.status === 'timed-out') {
        alreadySubmittedData = latestAttemptData;
        return;
      }
      if (latestAttemptData.status !== 'in-progress') {
        throw Object.assign(new Error('This quiz attempt is no longer in progress.'), { statusCode: 409 });
      }

      const batch: any = transaction;
    const completedAtTimestamp = FieldValue.serverTimestamp();

    // 6a. Update Quiz Attempt
    batch.update(attemptRef, {
      answers: evaluatedAnswers,
      markedQuestionIds,
      answeredCount,
      correctAnswers: correctCount,
      wrongAnswers: wrongCount,
      skippedAnswers: skippedCount,
      score,
      percentage,
      timeTakenSeconds: actualTimeTakenSeconds,
      status: finalStatus,
      completedAt: completedAtTimestamp,
    });

    // 6b. Update individual Question Progress & write authoritative correctAnswer to subcollection
    for (const q of evaluatedSnapshots) {
      const qProgressDoc = qProgressCol.doc(q.id);
      const ans = evaluatedAnswers[q.id];

      // Update student's persistent mastery stats
      batch.set(
        qProgressDoc,
        {
          questionId: q.id,
          subjectId: q.subjectId,
          topicId: q.topicId,
          subtopicId: q.subtopicId || null,
          viewed: true,
          answered: ans.selectedAnswer !== null,
          selectedAnswer: ans.selectedAnswer || null,
          isCorrect: ans.isCorrect,
          answeredAt: ans.selectedAnswer ? completedAtTimestamp : null,
          lastViewedAt: completedAtTimestamp,
        },
        { merge: true }
      );

      // Populate correctAnswer & explanation on the question snapshot now that attempt is completed
      batch.set(
        questionsSubcoll.doc(q.id),
        {
          correctAnswer: q.correctAnswer || null,
          explanation: q.explanation || '',
        },
        { merge: true }
      );

      // Update global community Question Analytics stats (questionStats/{questionId})
      const communityStatsDoc = db.collection('questionStats').doc(q.id);
      const communityPatch: Record<string, unknown> = {
        questionId: q.id,
        totalRespondents: FieldValue.increment(1),
        updatedAt: completedAtTimestamp,
      };
      if (!ans.selectedAnswer) {
        communityPatch.unansweredCount = FieldValue.increment(1);
      } else if (ans.isCorrect) {
        communityPatch.correctCount = FieldValue.increment(1);
        communityPatch[`optionCounts.${ans.selectedAnswer}`] = FieldValue.increment(1);
      } else {
        communityPatch.wrongCount = FieldValue.increment(1);
        communityPatch[`optionCounts.${ans.selectedAnswer}`] = FieldValue.increment(1);
      }
      batch.set(communityStatsDoc, communityPatch, { merge: true });
    }

    // 6c. Increment Subject Stats & per-node Node Stats by exact net delta
    const statsCol = userCol.collection('progressStats');
    const nodeStatsCol = userCol.collection('nodeStats');
    for (const [subjectId, deltas] of Object.entries(subjectDeltaMap)) {
      if (deltas.viewed > 0 || deltas.answered > 0 || deltas.correct !== 0) {
        const statsDoc = statsCol.doc(subjectId);
        batch.set(
          statsDoc,
          {
            subjectId,
            viewedCount: FieldValue.increment(deltas.viewed),
            answeredCount: FieldValue.increment(deltas.answered),
            correctCount: FieldValue.increment(deltas.correct),
            updatedAt: completedAtTimestamp,
          },
          { merge: true }
        );
        batch.set(
          nodeStatsCol.doc(subjectId),
          {
            nodeId: subjectId,
            viewedCount: FieldValue.increment(deltas.viewed),
            answeredCount: FieldValue.increment(deltas.answered),
            correctCount: FieldValue.increment(deltas.correct),
            updatedAt: completedAtTimestamp,
          },
          { merge: true }
        );
      }
    }

    // 6d. Phase 4.3 Analytics Aggregates (O(1) dashboard reads)
    // 6d-1. Overall Analytics Overview
    const analyticsOverviewDoc = userCol.collection('analytics').doc('overview');
    batch.set(
      analyticsOverviewDoc,
      {
        userId,
        totalQuizzes: FieldValue.increment(1),
        totalQuestionsAttempted: FieldValue.increment(answeredCount),
        totalCorrect: FieldValue.increment(correctCount),
        totalWrong: FieldValue.increment(wrongCount),
        totalSkipped: FieldValue.increment(skippedCount),
        totalScore: FieldValue.increment(score),
        totalDurationSeconds: FieldValue.increment(actualTimeTakenSeconds),
        lastQuizAt: completedAtTimestamp,
        lastScore: score,
        lastPercentage: percentage,
        updatedAt: completedAtTimestamp,
      },
      { merge: true }
    );

    // 6d-2. Subject Level Analytics Breakdown
    const subjectAttemptMap: Record<string, { subjectId: string; subjectName: string; attempted: number; correct: number; wrong: number }> = {};
    const topicAttemptMap: Record<string, { topicId: string; topicName: string; subjectId: string; subjectName: string; attempted: number; correct: number; wrong: number }> = {};

    for (const q of evaluatedSnapshots) {
      const ans = evaluatedAnswers[q.id];
      if (ans && ans.selectedAnswer) {
        if (q.subjectId) {
          if (!subjectAttemptMap[q.subjectId]) {
            subjectAttemptMap[q.subjectId] = {
              subjectId: q.subjectId,
              subjectName: q.subjectName || '',
              attempted: 0,
              correct: 0,
              wrong: 0,
            };
          }
          subjectAttemptMap[q.subjectId].attempted += 1;
          if (ans.isCorrect) subjectAttemptMap[q.subjectId].correct += 1;
          else subjectAttemptMap[q.subjectId].wrong += 1;
        }

        if (q.topicId) {
          if (!topicAttemptMap[q.topicId]) {
            topicAttemptMap[q.topicId] = {
              topicId: q.topicId,
              topicName: q.topicName || '',
              subjectId: q.subjectId || '',
              subjectName: q.subjectName || '',
              attempted: 0,
              correct: 0,
              wrong: 0,
            };
          }
          topicAttemptMap[q.topicId].attempted += 1;
          if (ans.isCorrect) topicAttemptMap[q.topicId].correct += 1;
          else topicAttemptMap[q.topicId].wrong += 1;
        }
      }
    }

    const subAnalyticsCol = userCol.collection('analytics_subjects');
    for (const [sId, sData] of Object.entries(subjectAttemptMap)) {
      const subDoc = subAnalyticsCol.doc(sId);
      batch.set(
        subDoc,
        {
          subjectId: sId,
          subjectName: sData.subjectName,
          quizzesCount: FieldValue.increment(attemptData.subjectId === sId ? 1 : 0),
          totalAttempted: FieldValue.increment(sData.attempted),
          totalCorrect: FieldValue.increment(sData.correct),
          totalWrong: FieldValue.increment(sData.wrong),
          lastAttemptAt: completedAtTimestamp,
          updatedAt: completedAtTimestamp,
        },
        { merge: true }
      );
    }

    // 6d-3. Topic Level Analytics Breakdown (For Weak/Strong classification)
    const topicAnalyticsCol = userCol.collection('analytics_topics');
    for (const [tId, tData] of Object.entries(topicAttemptMap)) {
      const topicDoc = topicAnalyticsCol.doc(tId);
      batch.set(
        topicDoc,
        {
          topicId: tId,
          topicName: tData.topicName,
          subjectId: tData.subjectId,
          subjectName: tData.subjectName,
          totalAttempted: FieldValue.increment(tData.attempted),
          totalCorrect: FieldValue.increment(tData.correct),
          totalWrong: FieldValue.increment(tData.wrong),
          lastAttemptAt: completedAtTimestamp,
          updatedAt: completedAtTimestamp,
        },
        { merge: true }
      );
    }

    // 6d-4. Daily Performance Bucket (For trend analysis)
    const todayStr = new Date().toISOString().split('T')[0];
    const dailyAnalyticsDoc = userCol.collection('analytics_daily').doc(todayStr);
    batch.set(
      dailyAnalyticsDoc,
      {
        date: todayStr,
        quizzesCount: FieldValue.increment(1),
        questionsAttempted: FieldValue.increment(answeredCount),
        correctCount: FieldValue.increment(correctCount),
        wrongCount: FieldValue.increment(wrongCount),
        totalScore: FieldValue.increment(score),
        timeSpentSeconds: FieldValue.increment(actualTimeTakenSeconds),
        updatedAt: completedAtTimestamp,
      },
      { merge: true }
    );

    });

    if (alreadySubmittedData) {
      return res.json({
        success: true,
        isIdempotent: true,
        attempt: { id: attemptId, ...alreadySubmittedData },
        questions: evaluatedSnapshots,
        correctAnswers: alreadySubmittedData.correctAnswers || 0,
        wrongAnswers: alreadySubmittedData.wrongAnswers || 0,
        skippedAnswers: alreadySubmittedData.skippedAnswers || 0,
        score: alreadySubmittedData.score || 0,
        percentage: alreadySubmittedData.percentage || 0,
      });
    }

    // Fetch updated attempt document to return clean representation
    const updatedAttemptSnap = await attemptRef.get();
    const finalAttemptData = { id: updatedAttemptSnap.id, ...updatedAttemptSnap.data() };

    return res.json({
      success: true,
      attempt: finalAttemptData,
      questions: evaluatedSnapshots,
      correctAnswers: correctCount,
      wrongAnswers: wrongCount,
      skippedAnswers: skippedCount,
      score,
      percentage,
    });
  } catch (error: any) {
    console.error('Server Quiz Evaluation Error:', error);
    const statusCode = Number(error?.statusCode) || 500;
    return res.status(statusCode).json({
      error: statusCode >= 500 ? 'Server evaluation service temporarily unavailable.' : error.message,
    });
  }
}
