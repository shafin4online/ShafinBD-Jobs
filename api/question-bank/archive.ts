import { ALL_JOB_SOLUTION_EXAMS, JOB_SOLUTION_CATEGORIES } from '../../src/modules/questionBank/data/jobSolutionsData.js';

function publicExam(exam: any) {
  return {
    ...exam,
    questions: (exam.questions || []).map((question: any) => {
      const { correctAnswer: _correctAnswer, explanation: _explanation, ...publicQuestion } = question;
      return publicQuestion;
    }),
  };
}

export default async function questionBankArchiveHandler(req: any, res: any) {
  if (req.method !== 'GET') return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  return res.json({
    success: true,
    categories: JOB_SOLUTION_CATEGORIES,
    exams: ALL_JOB_SOLUTION_EXAMS.map(publicExam),
  });
}
