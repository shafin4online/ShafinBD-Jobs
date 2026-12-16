import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { GoogleGenAI } from '@google/genai';

/**
 * Original Bangla Explanation Drafter (`@google/genai`)
 *
 * Reads a `.jsonl` file of public exam questions and drafts fresh, original,
 * copyright-free Bangla explanations + standard textbook/official references
 * for records that do not yet have an explanation (for human review before `db:import`).
 *
 * Usage:
 *   npm run db:draft-explanations -- dataset/raw/bcs-45.jsonl dataset/reviewed/bcs-45.jsonl
 */

interface RawQuestionRow {
  question: string;
  options: { A: string; B: string; C: string; D: string; E?: string };
  correct_answer: string;
  explanation?: string;
  source?: string;
  [key: string]: unknown;
}

async function runDrafter(inputFile: string, outputFile: string) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('Set a valid GEMINI_API_KEY in .env before running db:draft-explanations.');
  }

  const absIn = path.resolve(inputFile);
  const absOut = path.resolve(outputFile);
  if (!fs.existsSync(absIn)) {
    throw new Error(`Input file not found: ${absIn}`);
  }
  fs.mkdirSync(path.dirname(absOut), { recursive: true });

  const ai = new GoogleGenAI({ apiKey });
  const outStream = fs.createWriteStream(absOut, { encoding: 'utf8' });
  const rl = readline.createInterface({
    input: fs.createReadStream(absIn, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  let processed = 0;
  let drafted = 0;

  for await (const rawLine of rl) {
    const line = rawLine.trim();
    if (!line) continue;
    processed += 1;

    const row = JSON.parse(line) as RawQuestionRow;
    if (row.explanation && row.explanation.trim().length >= 30) {
      outStream.write(`${JSON.stringify(row)}\n`);
      continue;
    }

    const optLines = Object.entries(row.options || {})
      .filter(([, v]) => Boolean(v))
      .map(([k, v]) => `${k}) ${v}`)
      .join('\n');

    const prompt = `তুমি বাংলাদেশের বিসিএস ও সরকারি চাকরি পরীক্ষার একজন অভিজ্ঞ শিক্ষক। নিচের প্রশ্ন ও সঠিক উত্তরের জন্য ২–৩ বাক্যে স্পষ্ট, নির্ভুল ও সম্পূর্ণ মৌলিক বাংলা ব্যাখ্যা লিখো এবং স্ট্যান্ডার্ড পাঠ্যবই/অফিশিয়াল সূত্র উল্লেখ করো।

প্রশ্ন: ${row.question}
অপশনসমূহ:
${optLines}
সঠিক উত্তর: ${row.correct_answer}

শুধুমাত্র নিচের JSON ফরম্যাটে উত্তর দাও:
{"explanation": "...", "source": "..."}`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });
      const text = response.text?.trim() || '{}';
      const parsed = JSON.parse(text);
      row.explanation = String(parsed.explanation || row.explanation || '').trim();
      if (!row.source && parsed.source) {
        row.source = String(parsed.source).trim();
      }
      drafted += 1;
      console.log(`✍️  Drafted original explanation for row #${processed}`);
    } catch (err: any) {
      console.warn(`⚠️  Row #${processed} skipped AI draft: ${err?.message || err}`);
    }

    outStream.write(`${JSON.stringify(row)}\n`);
  }

  await new Promise<void>((resolve, reject) => {
    outStream.end(() => resolve());
    outStream.on('error', reject);
  });

  console.log(`✅ Done! Processed ${processed} rows (${drafted} original explanations drafted) -> ${absOut}`);
}

const [inArg, outArg] = process.argv.slice(2);
if (!inArg || !outArg) {
  console.error('Usage: npm run db:draft-explanations -- <input.jsonl> <output.jsonl>');
  process.exit(1);
}

runDrafter(inArg, outArg).catch((err) => {
  console.error('❌ Explanation drafter failed:', err);
  process.exitCode = 1;
});
