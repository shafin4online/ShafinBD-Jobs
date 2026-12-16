# ShafinBD Jobs — Category-Wise Master Question Dataset (`.jsonl`)

এই ফোল্ডার স্ট্রাকচারে ক্যাটাগরি ও সাবটপিক অনুযায়ী প্রশ্নগুলো **JSON Lines (`.jsonl`)** ফরম্যাটে সংরক্ষণ করা হয়।

## কেন `.jsonl` ফরম্যাট?
- প্রতিটি লাইনে ১টি করে প্রশ্ন থাকে, তাই ১০ লক্ষ প্রশ্ন থাকলেও RAM ফুরিয়ে না গিয়ে লাইন-বাই-লাইন PostgreSQL-এ ইমপোর্ট করা যায়।
- SHA-256 `duplicate_hash` দিয়ে অটো ডুপ্লিকেট চেক হয় — একই ফাইল বারবার রান করলেও ডুপ্লিকেট তৈরি হয় না।
- পাবলিক সরকারি পরীক্ষার প্রশ্নপত্র হুবহু রেখে প্রতিটি প্রশ্নে **ShafinBD Jobs-এর নিজস্ব ইউনিক ব্যাখ্যা (`explanation`)** ও স্ট্যান্ডার্ড পাঠ্যবই/অফিশিয়াল রেফারেন্স (`source`) সংরক্ষণ করুন।

## ফোল্ডার কাঠামো (উদাহরণ)
```text
dataset/
├── 01-bangla-literature/
│   ├── ancient-era/charyapada.jsonl
│   ├── medieval-era/mangalkavya.jsonl
│   └── modern-era/rabindranath.jsonl
├── 02-bangla-grammar/
│   └── sandhi.jsonl
└── 13-bank-preparation/
    └── banking-knowledge.jsonl
```

## ইমপোর্ট কমান্ড
```bash
# একটি ফাইল ইমপোর্ট:
npm run db:import -- dataset/sample/bangla-literature/charyapada.jsonl

# পুরো ফোল্ডারের সব .jsonl একসাথে ইমপোর্ট:
npm run db:import -- dataset/sample
```
