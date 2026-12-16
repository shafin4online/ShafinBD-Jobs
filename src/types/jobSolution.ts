import type { QuizQuestionSnapshot } from './questionBank.js';

export type JobSolutionCategory = 'bcs' | 'primary' | 'bank' | 'ntrca' | 'ministry';

export interface JobSolutionExam {
  id: string;
  title: string;
  category: JobSolutionCategory;
  categoryName: string;
  examYear: number;
  examDate?: string;
  organization: string;
  postName?: string;
  totalQuestions: number;
  totalMarks: number;
  durationMinutes: number;
  description: string;
  badgeText?: string;
  isPopular?: boolean;
  questionCount: number;
  questions: QuizQuestionSnapshot[];
  tags: string[];
}

export interface JobSolutionFilter {
  category: 'all' | JobSolutionCategory;
  year: number | 'all';
  searchQuery: string;
}
