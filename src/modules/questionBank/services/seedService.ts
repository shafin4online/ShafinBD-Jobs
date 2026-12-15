import { auth } from '../../../lib/firebase';

export const seedInitialQuestionBankIfEmpty = async (): Promise<boolean> => {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Sign in with an authorized admin account to seed sample questions.');
  const response = await fetch('/api/question-bank/seed', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await currentUser.getIdToken()}`,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) throw new Error(data.error || 'Could not seed the sample question bank.');
  return data.seeded === true;
};

export const seedBanglaQuestionBank = async (): Promise<{ inserted: number; duplicates: number; total: number }> => {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Sign in with an authorized admin account to seed Bangla questions.');
  const response = await fetch('/api/question-bank/seed', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await currentUser.getIdToken()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ scope: 'bangla' }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) throw new Error(data.error || 'Could not seed Bangla questions.');
  return { inserted: Number(data.inserted) || 0, duplicates: Number(data.duplicates) || 0, total: Number(data.total) || 0 };
};
