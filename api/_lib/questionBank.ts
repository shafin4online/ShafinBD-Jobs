export const VALID_ANSWER_KEYS = new Set(['A', 'B', 'C', 'D']);

export function stripQuestionAnswer(data: Record<string, any>) {
  const { correctAnswer: _correctAnswer, explanation: _explanation, ...publicData } = data;
  return publicData;
}

export function resolveAnswerKey(
  privateData: Record<string, any> | undefined,
  legacyQuestionData: Record<string, any> | undefined
) {
  const source = privateData || legacyQuestionData || {};
  const correctAnswer = String(source.correctAnswer || '').toUpperCase();
  if (!VALID_ANSWER_KEYS.has(correctAnswer)) return null;
  return {
    correctAnswer,
    explanation: String(source.explanation || ''),
  };
}

export function isValidQuestionId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 1500 && !value.includes('/');
}
