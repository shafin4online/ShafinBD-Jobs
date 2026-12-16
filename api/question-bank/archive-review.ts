import { ALL_JOB_SOLUTION_EXAMS } from '../../src/modules/questionBank/data/jobSolutionsData.js';

const VALID_ANSWERS = new Set(['A', 'B', 'C', 'D']);

export default async function questionBankArchiveReviewHandler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  try {
  const body = req.body || {};
  const examId = String(body.examId || '');
  const exam = ALL_JOB_SOLUTION_EXAMS.find((item) => item.id === examId);
  if (!exam) return res.status(404).json({ success: false, error: 'Archive exam not found.' });

  const requestedIds: string[] = Array.isArray(body.questionIds)
    ? [...new Set<string>((body.questionIds as unknown[]).map(String))].slice(0, 200)
    : Object.keys(body.selectedAnswers || {}).slice(0, 200);
  if (!requestedIds.length) return res.status(400).json({ success: false, error: 'Select at least one question to review.' });
  const questionById = new Map(exam.questions.map((question: any) => [String(question.id), question]));
  if (requestedIds.some((id) => !questionById.has(id))) {
    return res.status(400).json({ success: false, error: 'Review request contains a question outside this exam.' });
  }

  const selectedAnswers: Record<string, unknown> = body.selectedAnswers && typeof body.selectedAnswers === 'object' && !Array.isArray(body.selectedAnswers)
    ? body.selectedAnswers as Record<string, unknown>
    : {};
  const normalizedAnswers: Record<string, string | null> = {};
  for (const [id, answer] of Object.entries(selectedAnswers)) {
    const normalized = answer == null ? null : String(answer).trim().toUpperCase();
    if (!questionById.has(id) || (normalized !== null && !VALID_ANSWERS.has(normalized))) {
      return res.status(400).json({ success: false, error: 'Submitted answer list is invalid.' });
    }
    normalizedAnswers[id] = normalized;
  }

  const questions = requestedIds.map((id) => {
    const question: any = questionById.get(id);
    const correctAnswer = String(question.correctAnswer || '').toUpperCase();
    if (!VALID_ANSWERS.has(correctAnswer)) throw new Error(`Archive answer key is missing for ${id}.`);
    const selectedAnswer = normalizedAnswers[id] ?? null;
    return {
      id,
      selectedAnswer,
      isCorrect: selectedAnswer ? selectedAnswer === correctAnswer : null,
      correctAnswer,
      explanation: String(question.explanation || ''),
    };
  });
  const evaluated = Object.keys(normalizedAnswers).length > 0;
  const correct = evaluated ? questions.filter((question) => question.isCorrect === true).length : 0;
  const wrong = evaluated ? questions.filter((question) => question.selectedAnswer && question.isCorrect === false).length : 0;
  const skipped = evaluated ? questions.length - correct - wrong : 0;
  const parsedNegative = Number(body.negativeMarking ?? 0.5);
  const negativeMarking = Number.isFinite(parsedNegative) && parsedNegative >= 0 && parsedNegative <= 2 ? parsedNegative : 0.5;
  const rawScore = Math.max(0, correct - wrong * negativeMarking);
  return res.json({
    success: true,
    questions,
    ...(evaluated ? {
      result: {
        correct,
        wrong,
        skipped,
        total: questions.length,
        score: Math.round(rawScore * 100) / 100,
        percentage: Math.round((correct / (questions.length || 1)) * 100),
      },
    } : {}),
  });
  } catch (error: any) {
    console.error('[api/question-bank/archive-review] Server error:', error);
    return res.status(500).json({ success: false, error: 'Archive review service is temporarily unavailable.' });
  }
}
