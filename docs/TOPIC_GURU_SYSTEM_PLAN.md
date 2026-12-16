# ShafinBD Jobs — Topic Guru, Smart Search & Unified Practice Engine Master Plan

> **Document Purpose:** Production-ready product, UX, database, API, and phased engineering plan for building a **LiveMCQ Topic Guru–class (and superior)** topic-wise question bank, reading mode, random quiz engine, smart search, and personal study hub inside **ShafinBD Jobs** (`React 19 + Vite + Tailwind v4 + Express 5 + Firebase/Firestore`).
>
> **Research Basis:**
> - Live authenticated product walkthrough of `https://app.livemcq.com` (`/app/topic-guru`, multi-level subtopics, `All Questions` reading mode, `Random Quiz` setup → live exam → `Result Analysis` → `উত্তরপত্র`, `/app/smart-search`, and `/app/my-section`).
> - Technical stack & network inspection via **REA MCP** (`capture_browser_scenario` + `inspect_analysis_view`, Evidence ID `ev_d8361a337ab4fc11ecffb730ee5e95e78931d623deb65c8cf242bc783199b41a`).
> - Full codebase audit of `c:\shafinbdjobs` (`src/modules/questionBank/*`, `src/types/questionBank.ts`, `api/question-bank/*`, `firestore.rules`, `firestore.indexes.json`).

---

## 1. Executive Summary & Competitive Benchmark

LiveMCQ's **Topic Guru** succeeds because it turns a massive question bank (`813,000+` questions) into a calm, frictionless daily study loop: **Pick Subject → Drill into Micro-Topic → Read 50 Questions/Page with Instant Answer/Explanation/Analytics → Mark Read/Favorite → Take Instant Random Quiz on Unread/Favorite Questions**.

However, our live inspection also uncovered **major product gaps** in LiveMCQ (isolated Topic Guru stats disconnected from My Section, no weak-topic detection, no exam/year/difficulty filters inside Topic Guru, no negative-marking control, no editable answer mode, no personal notes or error reporting). Meanwhile, **ShafinBD Jobs already has strong foundations** (server-side private `questionAnswerKeys`, `randomKey` O(1) sampling, server-anchored quiz timers, `StudentAnalyticsDashboard`, and Express/Firestore backend) — we just need to unify and upgrade the experience.

### Feature Comparison Matrix

| Capability | LiveMCQ (Observed) | ShafinBD Jobs (Current Codebase) | ShafinBD Jobs (Target v2 Plan) |
|---|---|---|---|
| **Top-Level Categories** | 20 open cards (12 BCS subjects + 8 Job/Exam tracks) | Only 1 green button visible on main screen (hardcoded to Bangla) | Unified dynamic taxonomy hub (12 Core Subjects + 8+ Job/Exam Tracks) |
| **Multi-Level Tree** | Recursive N-level tree (`Subject → Topic → Subtopic`); parent can hold direct questions | Hardcoded `BANGLA_CATEGORY_TREE` for Bangla; flat/different UI for others | **Single unified recursive taxonomy engine** for all subjects & exam tracks |
| **Card Progress Ring & Counts** | Live `Read/Total`, `% পড়া হয়েছে`, `♥ Favorite`, `Subtopics`, `Questions` | Hardcoded `0/12.7K` & `0.00%` in `TopicListView.tsx`; `localStorage` boolean fav | Real O(1) Firestore roll-up stats (`viewedCount`, `favoriteCount`, `accuracy`) at every node |
| **Topic Search on Hub** | ❌ None on `/app/topic-guru` | Only inside non-Bangla list | ✅ Instant topic/subtopic jump search right on Topic Guru hub |
| **Reading Mode (`All Questions`)** | 50/page scrollable list, `Go to Page` modal, `Mark as read`, `Mark all as read`, `All/Fav/Read/Unread` filter | Single-question carousel (`QuestionPracticeView.tsx`), no bulk `Mark all as read` | **Dual Mode:** Default 50/page Scrollable Reader (LiveMCQ-style) + Focus Mode toggle |
| **Per-Question Actions** | `উত্তর` (inline green), `ব্যাখ্যা` (modal + `উৎস:`), `Question Analytics` (pie chart), `♥ Favorite` | Answer check/reveal, inline explanation, `♥ Favorite` (no community pie chart) | All 4 LiveMCQ actions **+ Personal Note + Report Error + Batch Answer Reveal** |
| **Reading Filters** | `All`, `Favorite`, `Read`, `Unread` | Client-side search, `difficulty`, `year` (loaded page only) | Server-backed `All/Fav/Read/Unread/Wrong` **+ Exam Category + Year + Difficulty** |
| **Random Quiz Scope** | Any node (Subject / Topic / Subtopic) + `All/Fav/Read/Unread` | Clicking `Random Quiz` on Bangla subtopics opens whole subject only | Scoped to **any node** (`subjectId`, `topicId`, `subtopicId`, `nodeId`) + personal pools |
| **Random Quiz Controls** | `1–500` Q, `1–180` min, fixed `-0.5` negative, fixed OMR 1-click lock | Fixed presets (`per-30s`, `total-10m`), `0/0.25/0.5` negative, editable answers | Custom `1–500` Q & `1–180` min (or Untimed) + Negative `0/0.25/0.5` + **OMR Lock toggle** |
| **Live Quiz Layout** | Single scrollable page, sticky bar, `All/Answered/Unanswered` filter | Single-question view + palette (`All/Answered/Unanswered/Marked`) | **Toggleable Layout:** Scrollable Exam Sheet (OMR style) or Single-Question + Palette |
| **Answersheet (`উত্তরপত্র`)** | 5-way filter (`All/Correct/Wrong/Answered/Unanswered`), Green/Red/Amber coding | 4-way filter (`All/Correct/Wrong/Skipped`) + Share + Speed pace | Full 5-way filter + Green/Red/Amber coding + `Analytics`, `ব্যাখ্যা`, `Favorite`, `Retake` |
| **Smart Search** | Dedicated `/app/smart-search`, 11 categories, 20 topics, 50/page, no highlighting | ❌ Not yet built | Dedicated Smart Search with **Bangla normalization, keyword highlighting, category + topic + year filters** |
| **Analytics & My Section Sync** | ❌ Topic Guru quizzes do NOT sync to My Section / Central Results / Wrong Answers | `StudentAnalyticsDashboard` exists (`strong/moderate/weak` topics) | **100% Unified:** Every read, favorite, and Topic Guru quiz feeds My Section, Weak Topics, Daily Streak & Wrong Bank |
| **Answer Key & Scraping Security** | Signed base64url token on `/questions` route; Next.js + CloudFront | Server-only `questionAnswerKeys` + active-quiz anti-cheat guard | Retain server-only answer keys + add signed scope tokens + rate limiting |

---

## 2. Observed LiveMCQ Architecture & UX Insights

### 2.1 Frontend & Infrastructure (Verified via REA MCP)
From REA passive capture (`ev_d8361a337ab4fc11ecffb730ee5e95e78931d623deb65c8cf242bc783199b41a`):
- **Framework:** Next.js App Router (`/_next/static/chunks/app/*`, `x-nextjs-prerender`, `x-nextjs-cache`).
- **Edge & Security:** AWS CloudFront CDN with `Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `CSP-Report-Only`.
- **Service Separation:** Web app (`app.livemcq.com`), dedicated profile/auth origin (`profile.livemcq.app`), analytics tagging (`tag.livemcq.com`).
- **URL Protection Pattern:** Question list pages use a signed expiring token route `/app/topic-guru/<base64urlPayload>.<signature>/questions` encoding `{ k: "tg-link", tagId, examType, total, ancestors, e: expiryMs }` to deter direct URL enumeration/scraping.

### 2.2 Key UX Patterns Worth Adopting
1. **Global Progress Visibility:** Top-of-page counter (`মোট প্রশ্ন Xটি · টপিক যুক্ত করা হয়েছে Yটি`) builds user trust and communicates scale.
2. **Consistent 3-Action Node Card:** Every non-leaf node shows `All Questions` (blue) | `All Subtopics` (amber/peach) | `Random Quiz` (green). Leaf nodes (`Subtopics: 0`) hide `All Subtopics` automatically.
3. **Scrollable 50-Question Reading Sheet:** For Bangladeshi job aspirants (BCS/Bank/Primary), rapidly scanning 50 questions per page with `Mark as read`, one-tap `উত্তর` green highlight, and `ব্যাখ্যা` modal (with textbook `উৎস:` citation) is dramatically faster than clicking "Next" 50 times.
4. **Community Question Analytics Modal:** Showing `মোট উত্তরদাতা`, `সঠিক`, `ভুল`, `উত্তর করেননি` + pie chart immediately tells students whether a question is a common trap or an easy must-know.
5. **OMR One-Click Lock Behavior (Optional Strict Mode):** Locking each option immediately on click simulates filling a real BCS OMR bubble sheet where answers cannot be erased — great for serious exam discipline, while keeping Editable Mode available for casual practice.
6. **Color-Coded Answersheet (`উত্তরপত্র`):**
   - **Green:** User picked the right option.
   - **Red:** User picked a wrong option.
   - **Amber/Yellow:** The true correct option when the user answered wrong or skipped.
7. **Dedicated Smart Search:** Fast cross-bank lookup filtered by **Exam Category** (11 tracks: BCS, Bank, NTRCA, DPE, BJS, BAR, Grade 9–13, Grade 14–20, etc.) + **Topic** (20 top-level subjects).

---

## 3. Current `shafinbdjobs` Codebase Gap Audit

Before adding features, we must fix these exact gaps identified in the current repository:

1. **[QuestionBankMain.tsx](file:///c:/shafinbdjobs/src/modules/questionBank/components/QuestionBankMain.tsx#L503-L523):**
   - `currentView === 'subjects'` renders ONLY a single button (`টপিক অনুযায়ী (Topic)`) that jumps straight into `subject-bangla`. All other Firestore `subjects`, global counters, Quick Access links (`Favorites`, `Analytics`, `Smart Search`, `Model Tests`, `Job Solutions`, `Quiz History`) are not surfaced cohesively on the main hub.
2. **[TopicListView.tsx](file:///c:/shafinbdjobs/src/modules/questionBank/components/TopicListView.tsx#L273-L528):**
   - Uses two diverging UIs: hardcoded `BANGLA_CATEGORY_TREE` dark cards for Bangla vs a separate light grid for all other subjects.
   - Hardcodes `0/${qCountFormatted}` and `0.00% প্রশ্ন পড়া হয়েছে` (lines 451 & 458) instead of reading real per-node user progress.
   - Stores topic favorites in `localStorage` as a boolean `0`/`1` instead of showing aggregated Firestore question favorites for that node.
   - `Random Quiz` button on Bangla nodes calls `onTakeSubjectQuiz()` (subject-wide) instead of scoping to the clicked topic/subtopic.
3. **[QuestionPracticeView.tsx](file:///c:/shafinbdjobs/src/modules/questionBank/components/QuestionPracticeView.tsx):**
   - Only supports 1-question-at-a-time navigation. Needs a default **50/page Scrollable Reading List** with `Mark as read` checkbox, `Mark all as read`, `Go to Page` jump modal, inline `উত্তর` reveal, `ব্যাখ্যা` modal with `উৎস:`, `Question Analytics` pie chart modal, and server-backed `All / Favorite / Read / Unread / Wrong` filter.
4. **[progressService.ts](file:///c:/shafinbdjobs/src/modules/questionBank/services/progressService.ts) & [questionBank.ts](file:///c:/shafinbdjobs/src/types/questionBank.ts):**
   - Currently tracks `progressStats/{subjectId}` only (no topic/subtopic progress roll-ups, no per-node `favoriteCount`, no global community `questionStats/{questionId}`).
   - `QuestionOptions` currently only types `A | B | C | D` (should optionally support `E` / `ঙ` for Bank/IBA 5-option questions).
5. **[QuizConfigModal.tsx](file:///c:/shafinbdjobs/src/modules/questionBank/components/QuizConfigModal.tsx) & [firestore.rules](file:///c:/shafinbdjobs/firestore.rules#L141-L154):**
   - `QuizConfigModal` does not accept `subtopicId` / `nodeId` or combine a selected node with `Unread / Read / Favorite / Wrong` filters.
   - `firestore.rules` currently caps `quizAttempts.totalQuestions <= 100` (raise to `<= 200` or `<= 500` if needed, while keeping server-side batch/snapshot limits safe) and does not allow custom timer minutes directly.
6. **Smart Search & Connected My Section:**
   - No dedicated `SmartSearchView` component or `/api/question-bank/search` endpoint exists yet.
   - No `MySectionView` uniting Favorites, Wrong & Unanswered, Daily Activity, Quiz History, Weak Topics, and Notes.

---

## 4. Target System Architecture for ShafinBD Jobs

### 4.1 Unified Multi-Level Taxonomy & Cross-Tagging Model

Instead of separate rigid `subjects` + `topics` + `subtopics` UIs with hardcoded Bangla trees, introduce a **Unified Recursive Taxonomy Tree** (`taxonomyNodes`) that coexists cleanly with existing `subjects / topics / subtopics` (backward-compatible migration):

```
Root (Topic Guru Hub)
├── Track Group A: Core Academic Subjects (12 BCS/Standard Subjects)
│   ├── 1. বাংলা সাহিত্য
│   │   ├── বাংলা সাহিত্যের প্রাচীন যুগ
│   │   │   ├── চর্যাপদ (leaf: subtopicCount = 0)
│   │   │   └── চর্যাপদের কবিগণ (leaf)
│   │   ├── বাংলা সাহিত্যের মধ্যযুগ
│   │   └── বাংলা সাহিত্যের আধুনিক যুগ
│   ├── 2. বাংলা ভাষা ও ব্যাকরণ
│   ├── 3. English Literature
│   ├── 4. English Language
│   ├── 5. বাংলাদেশ বিষয়াবলি
│   ├── 6. আন্তর্জাতিক বিষয়াবলি
│   ├── 7. ভূগোল ও দুর্যোগ ব্যবস্থাপনা
│   ├── 8. নৈতিকতা, মূল্যবোধ ও সুশাসন
│   ├── 9. সাধারণ বিজ্ঞান
│   ├── 10. কম্পিউটার ও তথ্যপ্রযুক্তি
│   ├── 11. গাণিতিক যুক্তি
│   └── 12. মানসিক দক্ষতা
└── Track Group B: Exam / Grade Preparation Tracks (8+ Tracks)
    ├── 13. Bank Preparation (9 sub-subjects → nested topics)
    ├── 14. শিক্ষক নিবন্ধন (NTRCA) প্রস্তুতি
    ├── 15. প্রাইমারি শিক্ষক নিয়োগ প্রস্তুতি
    ├── 16. ৯ম - ১৩তম গ্রেড পরীক্ষার প্রস্তুতি
    ├── 17. ১৪তম - ২০তম গ্রেড পরীক্ষার প্রস্তুতি
    ├── 18. IBA ফ্যাকাল্টি ভিত্তিক প্রস্তুতি
    ├── 19. সকল চাকরির পরীক্ষার জন্য গুরুত্বপূর্ণ ও কমন টপিক
    └── 20. টেকনিক্যাল বিষয়সমূহ
```

**Why Multi-Tagging (`nodeIds: string[]`) Matters:**
A single question (e.g., *"চর্যাপদ কোন গ্রন্থাগার থেকে আবিষ্কৃত হয়?"*) can belong to:
- Primary hierarchy: `["bangla-lit", "bangla-lit-ancient", "charyapada"]`
- Secondary exam tracks (optional): `["primary-prep", "primary-bangla"]`

Storing `ancestorNodeIds: string[]` (every direct & ancestor node ID) on each question allows:
- **O(1) single-index Firestore queries** (`where('ancestorNodeIds', 'array-contains', nodeId)`) for **any level** (Subject, Branch, Topic, or Leaf Subtopic) — solving the exact problem where intermediate parent nodes also hold direct questions!
- **Zero duplication** of questions across BCS, Bank, Primary, and NTRCA tracks.

---

### 4.2 Firestore Schema & Counter-Cache Design (1M+ Scale)

#### A. Public / Read-Optimized Collections

```ts
// 1. taxonomyNodes/{nodeId}  (Public read, Admin write)
export interface TaxonomyNode {
  id: string;
  parentId: string | null;          // null for top-level 20 subjects/tracks
  ancestorIds: string[];            // [rootId, ..., parentId] for instant breadcrumbs
  depth: number;                    // 0 = Subject/Track, 1 = Topic, 2 = Subtopic, 3+ = Deep
  trackGroup: 'core-subject' | 'exam-track';
  name: string;                     // e.g. "১. বাংলা সাহিত্য" or "i) চর্যাপদ"
  slug: string;
  description?: string;
  icon?: string;
  sortOrder: number;

  // Maintained atomically via server transactions / bulk import
  directChildCount: number;         // Direct child nodes
  totalDescendantCount: number;     // Shown as "Subtopics: N" (matches LiveMCQ roll-up)
  questionCount: number;            // Direct + all descendants (shown as "Questions: N")

  // Backward compatibility links to legacy collections
  legacySubjectId?: string;
  legacyTopicId?: string;
  legacySubtopicId?: string;

  isActive: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// 2. systemStats/questionBank  (Public read, Server/Admin write)
export interface QuestionBankGlobalStats {
  totalQuestions: number;           // e.g. 813289
  taggedQuestions: number;          // e.g. 732383
  activeNodesCount: number;
  taggingInProgress: boolean;       // Controls "টপিক যুক্ত করার কাজ চলমান রয়েছে।" banner
  updatedAt: Timestamp;
}

// 3. questions/{questionId}  (Server-only read/write via API; NEVER exposes answer keys)
export interface QuestionBankQuestionV2 {
  id: string;
  // Legacy fields retained for compatibility
  subjectId: string;
  topicId: string;
  subtopicId: string | null;

  // New unified taxonomy + search fields
  primaryNodeId: string;            // Deepest assigned node
  ancestorNodeIds: string[];        // All assigned nodes + their ancestors (array-contains query!)
  examCategories: string[];         // e.g. ["BCS", "PRIMARY"] (11 standard categories)
  examName?: string;                // e.g. "45th BCS Preliminary"
  examYear?: number;                // e.g. 2023
  examDateLabel?: string;           // e.g. "October, 2026"
  sourceCitation?: string;          // e.g. "বাংলা সাহিত্যের ইতিহাস — ড. মাহবুবুল আলম"

  question: string;
  options: { A: string; B: string; C: string; D: string; E?: string };
  difficulty: 'easy' | 'medium' | 'hard';
  tags: string[];

  // Search optimization (Bangla + English normalized tokens)
  searchTokens?: string[];          // Normalized keywords for fast fallback search

  // Uniform random sampling + deterministic descending numbering
  sequenceNumber: number;           // Auto-increment / timestamp-ordered display number
  randomKey: number;                // float [0, 1)
  duplicateHash?: string;
  isActive: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// 4. questionAnswerKeys/{questionId}  (STRICT Server-only Admin SDK)
export interface QuestionAnswerKey {
  questionId: string;
  correctAnswer: 'A' | 'B' | 'C' | 'D' | 'E';
  explanation: string;              // Supports structured bullet points / Markdown
  sourceCitation?: string;          // উৎস: ...
  updatedAt: Timestamp;
}

// 5. questionStats/{questionId}  (Community Question Analytics — Server-written)
export interface QuestionCommunityStats {
  questionId: string;
  totalRespondents: number;         // মোট উত্তরদাতা
  correctCount: number;             // সঠিক উত্তরদাতা
  wrongCount: number;               // ভুল উত্তরদাতা
  unansweredCount: number;          // উত্তর করেননি
  optionCounts: Record<'A' | 'B' | 'C' | 'D' | 'E', number>; // Bonus: option-wise distribution!
  updatedAt: Timestamp;
}
```

#### B. Per-User Private Subcollections (`users/{uid}/...`)

```ts
// 6. users/{uid}/nodeStats/{nodeId}  (O(1) Progress Ring & Favorite Counter per Node!)
export interface UserNodeStats {
  nodeId: string;
  readCount: number;                // Drives "0/11.8K" ring & "0.00% প্রশ্ন পড়া হয়েছে"
  favoriteCount: number;            // Drives red ♥ count on every Subject/Topic/Subtopic card!
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  accuracy: number;                 // 0..100 (Competitive edge over LiveMCQ!)
  updatedAt: Timestamp;
}

// 7. users/{uid}/questionProgress/{questionId}
export interface QuestionProgressV2 {
  questionId: string;
  primaryNodeId: string;
  ancestorNodeIds: string[];        // Enables fast per-node Read / Wrong filtering
  read: boolean;                    // Explicit "Mark as read" checkbox state
  answered: boolean;
  lastSelectedAnswer?: 'A' | 'B' | 'C' | 'D' | 'E';
  isCorrect?: boolean;
  wrongCount: number;               // Tracks repeated mistakes for Weak-Question priority
  readAt?: Timestamp;
  answeredAt?: Timestamp;
  updatedAt: Timestamp;
}

// 8. users/{uid}/favorites/{questionId}
export interface QuestionFavoriteV2 {
  questionId: string;
  primaryNodeId: string;
  ancestorNodeIds: string[];        // Enables instant per-node Favorite filter!
  createdAt: Timestamp;
}

// 9. users/{uid}/questionNotes/{questionId}  (Competitive Edge!)
export interface UserQuestionNote {
  questionId: string;
  noteText: string;                 // Max 2000 chars
  updatedAt: Timestamp;
}

// 10. questionReports/{reportId}  (Quality Control Loop)
export interface QuestionReport {
  id: string;
  questionId: string;
  userId: string;
  reason: 'wrong_answer' | 'typo' | 'wrong_topic' | 'missing_explanation' | 'duplicate' | 'other';
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: Timestamp;
}
```

#### C. Required Composite Indexes (`firestore.indexes.json`)
Add composite indexes on `questions`:
- `(isActive ASC, ancestorNodeIds ARRAY, createdAt DESC)` — Topic Guru Reading Mode pagination
- `(isActive ASC, ancestorNodeIds ARRAY, randomKey ASC)` — Topic Guru O(1) Random Quiz sampling
- `(isActive ASC, ancestorNodeIds ARRAY, difficulty ASC, randomKey ASC)`
- `(isActive ASC, ancestorNodeIds ARRAY, examYear DESC, createdAt DESC)`
- `(isActive ASC, examCategories ARRAY, createdAt DESC)` — Exam Category filtering
And on `users/{uid}/questionProgress` & `favorites` (collection group or subcollection):
- `(ancestorNodeIds ARRAY, read ASC, updatedAt DESC)`
- `(ancestorNodeIds ARRAY, isCorrect ASC, answeredAt DESC)`
- `(ancestorNodeIds ARRAY, createdAt DESC)` (on `favorites`)

> **Firestore Rules Note:** When implementing rules for `taxonomyNodes`, `systemStats`, `questionStats`, `users/{uid}/nodeStats`, `users/{uid}/questionNotes`, and `questionReports`, delegate `firestore.rules` authoring to the specialist `firestore-rules-author` subagent and verify with `npm run test:firestore-rules`.

---

### 4.3 Backend API Specification (`api/question-bank/*`)

| Endpoint | Method | Auth | Purpose & Key Behavior |
|---|---|---|---|
| `/api/question-bank/taxonomy` | `GET` | Optional | Returns `globalStats` + child `TaxonomyNode[]` for `parentId` (cached 60s on server). If Bearer token present, merges user's O(1) `nodeStats` (`readCount`, `favoriteCount`, `accuracy`). |
| `/api/question-bank/questions` | `GET` | Optional (Required for `read/unread/favorite/wrong` filters) | Supports `nodeId` (via `ancestorNodeIds`), `page` + `pageSize=50` (with cursor/offset jump for `Go to Page`), `status=all\|read\|unread\|favorite\|wrong`, `examCategory`, `examYear`, `difficulty`. Returns `{ questions, totalCount, page, totalPages, userStates: { [qId]: { read, favorite, hasNote } }, scopeToken }`. Never leaks `correctAnswer`. |
| `/api/question-bank/practice-check` | `POST` | Required | Existing `check` & `reveal` actions + new `reveal_batch` (for Reading Mode "Show all answers on page") + `get_analytics` (returns `questionStats/{id}`). Blocks answer reveals if question is inside an active `in-progress` quiz or `activeModelTests`. |
| `/api/question-bank/mark-read` | `POST` | Required | Accepts `{ questionIds: string[], read: boolean }` (1 item for single checkbox, up to 50 items for **`Mark all as read`**). Atomically updates `questionProgress` and increments/decrements `users/{uid}/nodeStats/{ancestorId}.readCount` for all `ancestorNodeIds`. |
| `/api/question-bank/favorite` | `POST` | Required | Toggles `users/{uid}/favorites/{questionId}` and atomically updates `users/{uid}/nodeStats/{ancestorId}.favoriteCount` across all ancestors so topic card `♥` counters stay 100% accurate in real time! |
| `/api/question-bank/question-analytics` | `GET` | Optional | Returns `questionStats/{questionId}` (`totalRespondents`, `correctCount`, `wrongCount`, `unansweredCount`, `optionCounts`) for the Pie Chart modal. |
| `/api/question-bank/quiz/start` | `POST` | Required | Server-side quiz generator: takes `{ nodeId?, filter: 'all'\|'unread'\|'read'\|'favorite'\|'wrong', difficulty?, examCategory?, questionCount (1–500), durationMinutes (0–180), negativeMarking (0\|0.25\|0.5), lockOnSelect: boolean }`. Samples uniformly using `randomKey` (or user pool intersection), creates `quizAttempts/{attemptId}`, returns clean sanitized snapshot. |
| `/api/quiz/submit` | `POST` | Required | Existing server-side grading enhanced to: (1) grade against `questionAnswerKeys`, (2) update `users/{uid}/analytics_*`, `nodeStats`, and `questionProgress` (marking answered questions as read + recording wrong counts), (3) **increment global `questionStats/{questionId}`** for community analytics! |
| `/api/question-bank/search` | `GET` | Optional | **Smart Search:** Query `q`, `category` (11 categories), `nodeId` (20 top-level subjects or any subtopic), `year`, `page`, `pageSize=50`. Phase 5A uses normalized Bangla/English token search (Firestore/in-memory inverted index for `<50k` Q); Phase 5B plugs in **Meilisearch / Typesense / Algolia** when crossing 50k–1M+ questions for sub-30ms typo-tolerant Bangla search & highlighting. |
| `/api/question-bank/notes` | `GET/PUT/DELETE` | Required | Personal per-question sticky notes. |
| `/api/question-bank/report` | `POST` | Required | Submit question error report to Admin review queue. |

---

## 5. Complete UI/UX & Route Blueprint

### 5.1 URL Routing Map (Clean, Shareable, Deep-Linkable)
Update `src/modules/questionBank/utils/questionBankRouter.ts` and `QuestionBankMain.tsx`:
- `/question-bank` → **Preparation Hub / Topic Guru Entry**
- `/question-bank/topic-guru` → **Topic Guru Main Hub** (All 20+ Subjects & Exam Tracks)
- `/question-bank/topic-guru/:nodeId` → **Recursive Subtopic Drill-Down** (works for Level 2, Level 3, Level 4+)
- `/question-bank/topic-guru/:nodeId/questions` → **50/Page Reading Mode + Focus Practice Mode**
- `/question-bank/topic-guru/:nodeId/quiz` → **Random Quiz Setup → Live Exam → Result Analysis → Answersheet**
- `/question-bank/smart-search` → **Smart Search**
- `/question-bank/my-section` → **My Section** (Unified Personal Study Dashboard)
- `/question-bank/analytics` → **Student Performance Analytics & Weak Topics**
- `/question-bank/model-tests` → **Live Competitive Model Tests**
- `/question-bank/job-solutions` → **Previous Job Solutions Archive**

---

### 5.2 Screen-by-Screen UX Specification

#### Screen 1: Topic Guru Hub (`/question-bank/topic-guru`)
- **Header Banner:** Clean royal/emerald gradient bar with `Back` button, title **`টপিক গুরু`**, and **`ⓘ` (তথ্য)** popover explaining the Topic → Read → Random Quiz workflow.
- **Quick Action Strip (Top Navigation):** Easy access pills for **`Smart Search`**, **`My Section`**, **`Analytics`**, **`Model Tests`**, and **`Job Solutions`** (so nothing is hidden!).
- **Global Counter & Search Bar:**
  - Counter line: `মোট প্রশ্ন 813,289টি · টপিক যুক্ত করা হয়েছে: 732,383টি` (dynamically from `systemStats/questionBank`).
  - **Instant Topic Jump Search** (`টপিক বা অধ্যায় খুঁজুন...`) + Track Filter Tabs (`সবগুলো` | `বিসিএস ও বিষয়ভিত্তিক (১২)` | `চাকরি ও ব্যাংক প্রস্তুতি (৮)`).
- **Topic Node Card Component (`TopicNodeCard.tsx`):**
  - Top row: Numbered Title (`১. বাংলা সাহিত্য`) + subtle `Accuracy` pill (if user has quiz history on this node) + clickable Share Link icon + Red `♥ <favoriteCount>`.
  - Middle row:
    - Animated SVG **Circular Progress Ring** (`readCount / formattedTotal`, e.g., `120/11.8K`)
    - Read stat: `1.02% প্রশ্ন পড়া হয়েছে`
    - Counts: `Subtopics: 39` (hidden when `0`) & `Questions: 11,813`
  - Bottom row (3 responsive action buttons):
    - **`All Questions`** → opens `/question-bank/topic-guru/:nodeId/questions`
    - **`All Subtopics`** (only when `totalDescendantCount > 0`) → opens `/question-bank/topic-guru/:nodeId`
    - **`Random Quiz`** → opens `/question-bank/topic-guru/:nodeId/quiz` pre-scoped to this exact node

#### Screen 2: Recursive Subtopic Drill-Down (`/question-bank/topic-guru/:nodeId`)
- Sticky **Breadcrumb Bar:** `টপিক গুরু > ১. বাংলা সাহিত্য > বাংলা সাহিত্যের প্রাচীন যুগ` (built directly from `node.ancestorIds`).
- **Parent Quick-Action Header:** Shows current node's total questions, read %, and quick buttons to open `All Questions` or `Random Quiz` for the *entire parent branch* (including direct questions attached to the parent).
- **Children List:** Renders the exact same `TopicNodeCard` for every child node (`directChildCount`). On leaf nodes (`Subtopics: 0`), `All Subtopics` is omitted cleanly.

#### Screen 3: Question Reader & Practice View (`/question-bank/topic-guru/:nodeId/questions`)
- **Mode Switcher:**
  - **লিস্ট রিডার (Default — 50/Page Scrollable View):** Optimized for high-speed study just like LiveMCQ.
  - **ফোকাস মোড (Single Question):** Retains the existing interactive one-by-one view from `QuestionPracticeView.tsx`.
- **Sticky Top & Bottom Toolbar:**
  - Pagination: `<` | Clickable **`1 / 6`** (opens **`Go to Page`** modal with numeric input `1..totalPages`) | `>`
  - **`Mark all as read`** button (marks all 50 questions on current page as read in 1 atomic API call with optimistic UI)
  - **`Filter`** toggle button → expands inline filter drawer:
    - Progress Ring (`read / total · X.XX% Completed`)
    - Status Radio Chips: **`All`** | **`Unread`** | **`Read`** | **`Favorite`** | **`Wrong`**
    - Extra Dropdowns (Advantage over LiveMCQ): **`Exam Category`** | **`Year`** | **`Difficulty`**
  - Optional toggle: **`সব উত্তর দেখুন`** (batch reveal for rapid revision, disabled during active exams).
- **Question Card Anatomy (`QuestionReaderCard.tsx`):**
  - Header: Descending/sequential question number (`281.`), metadata chips (`45th BCS`, `2023`, `কঠিন`), and top-right **`Mark as read`** checkbox.
  - Stem + Bangla Options **`ক`, `খ`, `গ`, `ঘ`** (and **`ঙ`** if present).
  - Bottom Action Bar:
    1. **`উত্তর`**: Calls `/api/question-bank/practice-check` (`action: 'reveal'`), highlights correct option in green (toggleable).
    2. **`ব্যাখ্যা`**: Opens clean modal showing structured explanation + **`উৎস:`** textbook/law citation.
    3. **`Analytics` (Pie Chart icon)**: Opens **`Question Analytics`** modal showing `মোট উত্তরদাতা`, `সঠিক উত্তরদাতা`, `ভুল উত্তরদাতা`, `উত্তর করেননি`, color-coded SVG pie chart, and option-wise selection % bars.
    4. **`♥ Favorite`**: Toggles bookmark & updates topic card heart counter.
    5. **`Note` (Sticky Note icon)**: Opens compact inline/modal personal note editor.
    6. **`Report` (Flag icon)**: Opens quick error-report dialog (`ভুল উত্তর`, `বানান ভুল`, `ভুল টপিক`, `ব্যাখ্যা নেই`).
- **Floating Helper:** Circular bottom-right **`↓ নিচে যান` / `↑ উপরে যান`** button.

#### Screen 4: Scoped Random Quiz Engine (`/question-bank/topic-guru/:nodeId/quiz`)
4-stage flow with clean state preservation:

1. **Setup Stage:**
   - Scope Banner: Clearly displays which Subject/Topic/Subtopic is selected (e.g., `i) চর্যাপদ — মোট ২৮১টি প্রশ্ন`).
   - **`Number of Questions`**: Numeric input `1–500` + quick presets (`10`, `20`, `50`, `100`).
   - **`Time of Exam`**: Numeric input `1–180` minutes + `সময়সীমাহীন (Untimed)` checkbox (auto-suggests smart default like `0.5 min/question` or `20 Q = 10 min`).
   - **`Filter Questions`**: Radio options — **`All`** | **`Unread`** | **`Read`** | **`Favorite`** | **`Wrong`** (with live available count preview!).
   - **`Negative Marking`**: Segmented selector — **`0` (নেই)** | **`-0.25`** | **`-0.50` (BCS স্ট্যান্ডার্ড)**.
   - **`Answer Behavior`**:
     - **`OMR লক মোড (BCS স্টাইল)`**: Clicking an option locks it immediately in solid blue (cannot change — simulates real exam).
     - **`ফ্লেক্সিবল মোড`**: Allows changing or clearing an answer before submit.
   - **`Display Layout`**: `সব প্রশ্ন এক পেজে (Scrollable)` vs `একটি করে প্রশ্ন (Focus + Palette)`.
   - Buttons: **`Cancel`** & **`Start Exam`**.

2. **Live Exam Stage:**
   - **Sticky Header:** `Filter By` button (`All Questions` | `Answered` | `Unanswered` | `Marked`), Live Countdown Timer (`MM:SS` turning red under 1 min, server-anchored & reload-safe), Progress (`2 of 20`), and **`Submit`** button.
   - **Question List (or Single View):** Numbered `১)`, `২)`, `৩)` with instant incremental auto-save.
   - **Submit Confirmation Modal (`Warning!`):** Shows Total Questions, Answered, and **Unanswered count highlighted in red**, with `না (ফিরে যান)` and `হ্যাঁ, জমা দিন`.

3. **Result Analysis Stage:**
   - Circular **Accuracy Ring** (clearly displaying both `Score Percentage` and `Attempted Accuracy %`)
   - Student Name, Topic/Quiz Title, Date, **Time Taken & Pace Badge** (`অভ্যস্ততা/গতি`)
   - **`আপনার মার্কস`** box showing exact score formula (`+Right - Wrong × NegativeMark`)
   - 3 Breakdown Cards: **`Right` (Green)**, **`Wrong` (Red)**, **`Unanswered` (Grey)**
   - Actions: **`View Answersheet (উত্তরপত্র)`**, **`Retake Quiz`**, **`Share Result`**, **`Weak Topic Analytics`**, **`Back to Topic`**.

4. **Answersheet (`উত্তরপত্র`) Stage:**
   - Sticky Header with **`Filters By`** modal: `All Questions` | `Correct Answered` | `Wrong Answered` | `Answered` | `Unanswered`.
   - Exact visual color system:
     - Correct selection → **Green**
     - Wrong selection → **Red**, with true answer highlighted **Amber/Yellow**
     - Unanswered → True answer highlighted **Amber/Yellow**
   - Per-question actions: **`Question Analytics`**, **`ব্যাখ্যা`**, **`♥ Favorite`**, **`Note`**, **`Report`**.

#### Screen 5: Smart Search (`/question-bank/smart-search`)
- Clean search header with auto-focus input (`প্রশ্ন, অপশন বা ব্যাখ্যা খুঁজুন...`) + Clear button + Recent Search Chips (saved locally).
- Filter Bar:
  - **`All Categories`** modal/sheet (11+ standard job exam categories: `BCS`, `BANK`, `NTRCA`, `Primary (DPE)`, `BJS`, `BAR`, `9th–13th Grade`, `14th–20th Grade`, `IBA`, `BCS Special`, `Others`).
  - **`Topic`** modal/sheet (All 20+ Topic Guru subjects, searchable).
  - **`Year`** optional dropdown.
- Results List (50/page with `< | 1 / N | >` + `Go to Page`):
  - Displays exam date/source tag, **highlighted matching keywords**, options (`ক`–`ঘ`/`ঙ`), and full actions: **`উত্তর দেখুন`**, **`ব্যাখ্যা দেখুন`**, **`Analytics`**, **`♥ Favorite`**, **`Mark as read`**.

#### Screen 6: Connected "My Section" Hub (`/question-bank/my-section`)
Fixes LiveMCQ's biggest architectural weakness by unifying everything:
- **Today's Study & Exam Summary:** `Questions Read Today` | `Quizzes Taken` | `Time Studied` | `Avg Accuracy` | `Daily Streak 🔥`.
- **Quick Access Grid (Scoped to User's Active Tracks):**
  - `My Favorites` (with topic filter + one-click Favorite Quiz)
  - `Wrong & Unanswered Bank` (includes mistakes from **both** Topic Guru Random Quizzes AND Live Model Tests!)
  - `Weak Topics Radar` (auto-surfaces topics with `< 50%` accuracy from `analytics_topics` with one-click Revision Quiz)
  - `Quiz & Model Test History`
  - `My Notes`
  - `Study Routine / Target Tracks` (customizable user focus tracks like BCS + Bank).

---

## 6. Phased Implementation Roadmap

### Phase 1: Unified Taxonomy, Counter Caches & Schema Upgrade (Foundation)
- **Deliverables:**
  1. Add `TaxonomyNode`, `QuestionBankGlobalStats`, `QuestionCommunityStats`, `UserNodeStats`, `UserQuestionNote`, `QuestionReport` types to `src/types/questionBank.ts`.
  2. Write idempotent migration/seed script (`scripts/migrateTaxonomyNodes.ts`) converting existing `subjects`, `topics`, `subtopics`, and `BANGLA_CATEGORY_TREE` into `taxonomyNodes` + backfilling `ancestorNodeIds` on `questions`, `questionProgress`, and `favorites`, plus initializing `systemStats/questionBank`.
  3. Add composite indexes in `firestore.indexes.json` and update `firestore.rules` (via `firestore-rules-author` + `npm run test:firestore-rules`).
  4. Build `/api/question-bank/taxonomy`, `/api/question-bank/mark-read`, `/api/question-bank/favorite`, and `/api/question-bank/question-analytics`.
- **Verification:** Unit tests for roll-up counters (`readCount`, `favoriteCount`, `questionCount`), Firestore rules emulator test pass, O(1) read verification.

### Phase 2: Topic Guru Hub & Recursive Drill-Down UI
- **Deliverables:**
  1. Redesign `QuestionBankMain.tsx` landing hub to show the full **Topic Guru** experience (Global Counter Banner, Topic Search, Track Tabs, Quick Access to Smart Search / My Section / Analytics / Model Tests / Job Solutions).
  2. Replace hardcoded `TopicListView.tsx` with unified **`TopicGuruHubView.tsx`**, **`TopicNodeDrilldownView.tsx`**, and **`TopicNodeCard.tsx`** (real SVG circular progress rings, live Firestore `readCount` & `favoriteCount`, accuracy badges, automatic hiding of `All Subtopics` on leaf nodes).
  3. Update `questionBankRouter.ts` for `/question-bank/topic-guru/:nodeId` deep links and browser history support.
- **Verification:** Navigate all 3+ levels across Bangla, English, and Bank tracks; confirm counts and URLs persist across browser refresh.

### Phase 3: 50/Page Scrollable Question Reader & Analytics Modals
- **Deliverables:**
  1. Build **`QuestionReaderListView.tsx`** (50/page scrollable reader, `< | 1 / N | >` + `Go to Page` modal, `Mark as read` checkbox, `Mark all as read`, inline `Filter` drawer with progress ring + `All/Unread/Read/Favorite/Wrong` + `Category/Year/Difficulty`, floating scroll button).
  2. Build reusable modals: **`QuestionExplanationModal.tsx`** (with `উৎস:` citation), **`QuestionAnalyticsModal.tsx`** (SVG pie chart + option distribution), **`QuestionNoteModal.tsx`**, **`QuestionReportModal.tsx`**.
  3. Keep `QuestionPracticeView.tsx` accessible via a clean `লিস্ট রিডার / ফোকাস মোড` switcher.
  4. Add `reveal_batch` support in `/api/question-bank/practice-check` (respecting active-exam anti-cheat locks).
- **Verification:** Mark individual and bulk-50 questions as read, refresh Topic Guru hub, verify parent & root progress rings update immediately; verify active-quiz lock still blocks answer reveal (`409`).

### Phase 4: Topic-Scoped Random Quiz, OMR Lock & Unified Analytics Sync
- **Deliverables:**
  1. Build **`TopicQuizSetupView.tsx`** (pre-scoped to clicked `nodeId`, custom `1–500` Q & `1–180` min, `All/Unread/Read/Favorite/Wrong` pool selector, `0/0.25/0.5` negative marking, OMR Lock vs Flexible toggle, Scrollable vs Single layout toggle).
  2. Build `/api/question-bank/quiz/start` for uniform `randomKey` + personal pool sampling on any `nodeId`.
  3. Upgrade `QuizPlayerView.tsx` to support Scrollable Exam Sheet mode, OMR 1-click lock mode, live `Filter By` modal (`All/Answered/Unanswered/Marked`), and Warning submit confirmation modal.
  4. Upgrade `QuizResultView.tsx` with Circular Accuracy Ring, `View Answersheet (উত্তরপত্র)` 5-way filter, Green/Red/Amber color coding, and per-question `Analytics` + `ব্যাখ্যা` + `Favorite`.
  5. Update `/api/quiz/submit` to atomically update global `questionStats/{questionId}` AND user `nodeStats` + `analytics_*` so Topic Guru quizzes sync seamlessly with My Section and Weak Topics!
- **Verification:** Run full 3-question and 20-question quizzes in both OMR Lock and Flexible modes; verify exact `-0.5` / `-0.25` / `0` scoring, community `questionStats` increment, and Weak Topic reflection in Analytics.

### Phase 5: Smart Search, Connected My Section & Admin Bulk Tools
- **Deliverables:**
  1. Build `/api/question-bank/search` (Bangla Unicode normalization — handling `য়`/`য`, `ড়`/`র`, zero-width joiners — with category, topic, and year filters; designed behind a `SearchProvider` interface so upgrading from Firestore token index to Meilisearch/Typesense takes zero UI changes).
  2. Build **`SmartSearchView.tsx`** (`/question-bank/smart-search`) with Category sheet, Topic sheet, keyword highlighting, 50/page pagination, and full question actions.
  3. Build **`MySectionView.tsx`** (`/question-bank/my-section`) uniting Today's Activity, Favorites, Wrong & Unanswered Bank, Weak Topics Radar, Quiz History, and My Notes.
  4. Upgrade `ExcelBulkQuestionImporter.tsx` & `AdminQuestionBankManagement.tsx` to assign multiple `taxonomyNodes`, `examCategories`, `sourceCitation`, optional 5th option `E`, and review `questionReports`.
- **Verification:** Search Bangla/English terms (`চর্যাপদ`, `Negotiable Instruments`), verify `<300ms` response, accurate category/topic filtering, and end-to-end Admin import → Topic Guru visibility.

---

## 7. Security, Performance & Cost-Control Guardrails

1. **Zero Client-Side Answer Key Leakage:** Maintain strict separation of `questions` vs `questionAnswerKeys` (`allow read, write: if false` in Firestore). Answer keys are served ONLY via authenticated `/api/question-bank/practice-check` and `/api/quiz/submit`, never in initial list payloads.
2. **Anti-Scraping Protection (Inspired by LiveMCQ):**
   - Optional HMAC-signed scope/page tokens (`tg-link` style with short expiry) on `/api/question-bank/questions` and `/api/question-bank/search`.
   - Per-IP and per-UID rate limiting on question listing, search, and batch answer reveal endpoints.
3. **Firestore Read Cost Control (1M+ Questions):**
   - **Never** run `COUNT(*)` or scan `questionProgress` on the Topic Guru hub — always read O(1) `taxonomyNodes` + `users/{uid}/nodeStats`.
   - Cache the public `taxonomyNodes` tree in server memory (`60s`–`300s` TTL) + HTTP `Cache-Control: public, s-maxage=60` so thousands of users share near-zero Firestore reads when browsing topics.
   - Batch `Mark all as read` in chunks of 50 with a single server request updating ancestor `nodeStats` once per ancestor (`FieldValue.increment(newlyReadCount)`), rather than 50 × depth separate increments!
4. **Bangla Typography & Mobile-First Ergonomics:**
   - Use clean Bangla numerals (`src/utils/banglaNumber.ts`), crisp line-height (`leading-relaxed`) for long Bangla stems/explanations, and ≥44px touch targets for mobile exam takers.
