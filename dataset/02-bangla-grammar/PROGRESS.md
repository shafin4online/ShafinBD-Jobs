# Category 2: ২. বাংলা ভাষা ও ব্যাকরণ — Content Authoring & Accuracy Progress

প্রতিটি প্রশ্ন স্ট্যান্ডার্ড পাঠ্যবই (*NCTB ৯ম-১০ম শ্রেণির বাংলা ভাষার ব্যাকরণ [ধ্রুপদি ও নতুন সংস্করণ], বাংলা একাডেমি প্রমিত বাংলা বানানের নিয়ম ও আধুনিক বাংলা অভিধান, ড. হায়াৎ মামুদ, ড. মুহম্মদ শহীদুল্লাহ, ড. সুনীতিকুমার চট্টোপাধ্যায়, মুহম্মদ আবদুল হাই*) যাচাই করে ১১-ধাপ অডিট-গ্রেড পাইপলাইনে তৈরি ও PostgreSQL-এ ইমপোর্ট করা হচ্ছে।

| অধ্যায় / সাবটপিক | ফাইল (`dataset/02-bangla-grammar/...`) | স্ট্যাটাস | ইমপোর্টেড প্রশ্ন |
|---|---|---|---:|
| বাংলা ভাষা → ভাষা ও বাংলা ভাষারীতি | `01-bangla-bhasha/bhasha-o-bhashariti.jsonl` + `-r2.jsonl` | ✅ Batch 14 + 20 সম্পন্ন | 80 |
| বাংলা ভাষা → বাংলা ব্যাকরণ ও এর আলোচ্য বিষয় | `01-bangla-bhasha/byakoron-o-alochyo-bishoy.jsonl` + `-r2.jsonl` | ✅ Batch 14 + 20 সম্পন্ন | 80 |
| ধ্বনিতত্ত্ব → ধ্বনি ও বর্ণ প্রকরণ | `02-dhwonitotto/dhwoni-o-borno-prokoron.jsonl` + `-r2` + `-r3` | ✅ Batch 14 + 20 + R3 সম্পন্ন | 150 |
| ধ্বনিতত্ত্ব → ধ্বনির উচ্চারণ বিধি | `02-dhwonitotto/dhwonir-uchharon-bidhi.jsonl` + `-r2.jsonl` | ✅ Batch 14 + 20 সম্পন্ন | 80 |
| ধ্বনিতত্ত্ব → ধ্বনি পরিবর্তন | `02-dhwonitotto/dhwoni-poriborton.jsonl` + `-r2.jsonl` | ✅ Batch 14 + 20 সম্পন্ন | 90 |
| ধ্বনিতত্ত্ব → ণত্ব বিধান ও ষত্ব বিধান | `02-dhwonitotto/notwo-o-shotwo-bidhan.jsonl` + `-r2.jsonl` | ✅ Batch 14 + 20 সম্পন্ন | 90 |
| ধ্বনিতত্ত্ব → সন্ধি → স্বরসন্ধি | `02-dhwonitotto/shondhi-sworo.jsonl` + `-r2` + `-r3` | ✅ Batch 14 + 20 + R3 সম্পন্ন | 130 |
| ধ্বনিতত্ত্ব → সন্ধি → ব্যঞ্জন সন্ধি | `02-dhwonitotto/shondhi-byanjon.jsonl` + `-r2.jsonl` | ✅ Batch 14 + 20 সম্পন্ন | 80 |
| ধ্বনিতত্ত্ব → সন্ধি → বিসর্গ সন্ধি | `02-dhwonitotto/shondhi-bisorgo.jsonl` + `-r2.jsonl` | ✅ Batch 14 + 20 সম্পন্ন | 80 |
| শব্দ প্রকরণ → শব্দের শ্রেণিবিভাগ → গঠনমূলক শ্রেণি | `03-shobdo-prokoron/shobdo-gothonmulok.jsonl` + `-r2.jsonl` | ✅ Batch 15 + 21 সম্পন্ন | 70 |
| শব্দ প্রকরণ → শব্দের শ্রেণিবিভাগ → অর্থমূলক শ্রেণি | `03-shobdo-prokoron/shobdo-orthomulok.jsonl` + `-r2.jsonl` | ✅ Batch 15 + 21 সম্পন্ন | 70 |
| শব্দ প্রকরণ → শব্দের শ্রেণিবিভাগ → উৎসমূলক শ্রেণি | `03-shobdo-prokoron/shobdo-utshomulok.jsonl` + `-r2.jsonl` | ✅ Batch 15 + 21 সম্পন্ন | 80 |
| শব্দ প্রকরণ → শব্দের উৎস ও মূল | `03-shobdo-prokoron/shobder-utsho-mul.jsonl` + `-r2.jsonl` | ✅ Batch 15 + 21 সম্পন্ন | 100 |
| শব্দ প্রকরণ → ধাতু ও প্রত্যয় → কৃৎ প্রত্যয় | `03-shobdo-prokoron/prottoy-krit.jsonl` + `-r2` + `-r3` | ✅ Batch 15 + 21 + R3 সম্পন্ন | 140 |
| শব্দ প্রকরণ → ধাতু ও প্রত্যয় → তদ্ধিত প্রত্যয় | `03-shobdo-prokoron/prottoy-toddhit.jsonl` + `-r2.jsonl` | ✅ Batch 15 + 21 সম্পন্ন | 90 |
| শব্দ প্রকরণ → লিঙ্গ (Gender) | `03-shobdo-prokoron/lingo-gender.jsonl` + `-r2.jsonl` | ✅ Batch 15 + 21 সম্পন্ন | 70 |
| শব্দ প্রকরণ → সংখ্যাবাচক শব্দ | `03-shobdo-prokoron/songkhyabachok-shobdo.jsonl` + `-r2.jsonl` | ✅ Batch 15 + 21 সম্পন্ন | 70 |
| শব্দ প্রকরণ → দ্বিরুক্ত বাচক শব্দ | `03-shobdo-prokoron/dwirukto-bachok-shobdo.jsonl` + `-r2.jsonl` | ✅ Batch 15 + 21 সম্পন্ন | 70 |
| শব্দ প্রকরণ → বচন (Numbers) | `03-shobdo-prokoron/bochon-numbers.jsonl` + `-r2.jsonl` | ✅ Batch 15 + 21 সম্পন্ন | 70 |
| শব্দ প্রকরণ → পদাশ্রিত নির্দেশক | `03-shobdo-prokoron/podashrito-nirdeshok.jsonl` + `-r2.jsonl` | ✅ Batch 15 + 21 সম্পন্ন | 60 |
| শব্দ প্রকরণ → সমাস → দ্বন্দ্ব সমাস | `03-shobdo-prokoron/shomash-dwondwo.jsonl` + `-r2.jsonl` | ✅ Batch 16 + 22 সম্পন্ন | 70 |
| শব্দ প্রকরণ → সমাস → দ্বিগু সমাস | `03-shobdo-prokoron/shomash-digu.jsonl` + `-r2.jsonl` | ✅ Batch 16 + 22 সম্পন্ন | 70 |
| শব্দ প্রকরণ → সমাস → কর্মধারয় সমাস | `03-shobdo-prokoron/shomash-kormodharoy.jsonl` + `-r2` + `-r3` | ✅ Batch 16 + 22 + R3 সম্পন্ন | 140 |
| শব্দ প্রকরণ → সমাস → তৎপুরুষ সমাস | `03-shobdo-prokoron/shomash-totpurush.jsonl` + `-r2.jsonl` | ✅ Batch 16 + 22 সম্পন্ন | 90 |
| শব্দ প্রকরণ → সমাস → বহুব্রীহি সমাস | `03-shobdo-prokoron/shomash-bohubrihi.jsonl` + `-r2` + `-r3` | ✅ Batch 16 + 22 + R3 সম্পন্ন | 140 |
| শব্দ প্রকরণ → সমাস → অব্যয়ীভাব সমাস | `03-shobdo-prokoron/shomash-obboyibhab.jsonl` + `-r2.jsonl` | ✅ Batch 16 + 22 সম্পন্ন | 70 |
| শব্দ প্রকরণ → সমাস → অন্যান্য সমাস | `03-shobdo-prokoron/shomash-onnyanno.jsonl` + `-r2.jsonl` | ✅ Batch 16 + 22 সম্পন্ন | 70 |
| শব্দ প্রকরণ → উপসর্গ | `03-shobdo-prokoron/uposorgo.jsonl` + `-r2` + `-r3` | ✅ Batch 16 + 22 + R3 সম্পন্ন | 150 |
| শব্দ প্রকরণ → শব্দ সম্পর্কিত অন্যান্য বিষয় | `03-shobdo-prokoron/shobdo-bibidh.jsonl` + `-r2.jsonl` | ✅ Batch 16 + 22 সম্পন্ন | 70 |
| পদ প্রকরণ → পদ ও পদের শ্রেণিবিভাগ | `04-pod-prokoron/pod-o-shrenibibhag.jsonl` + `-r2.jsonl` | ✅ Batch 17 + 23 সম্পন্ন | 70 |
| পদ প্রকরণ → বিশেষ্য, বিশেষণ, সর্বনাম ও অব্যয় পদ | `04-pod-prokoron/bisheshyo-bisheson-shorbonam-obboy.jsonl` + `-r2.jsonl` | ✅ Batch 17 + 23 সম্পন্ন | 90 |
| পদ প্রকরণ → ক্রিয়াপদ | `04-pod-prokoron/kriyapod.jsonl` + `-r2.jsonl` | ✅ Batch 17 + 23 সম্পন্ন | 80 |
| পদ প্রকরণ → ক্রিয়ার কাল ও এর প্রয়োগ | `04-pod-prokoron/kriyar-kal-o-proyog.jsonl` + `-r2.jsonl` | ✅ Batch 17 + 23 সম্পন্ন | 70 |
| পদ প্রকরণ → অনুসর্গ | `04-pod-prokoron/onushargo.jsonl` + `-r2.jsonl` | ✅ Batch 17 + 23 সম্পন্ন | 70 |
| পদ প্রকরণ → পদ সংক্রান্ত অন্যান্য বিষয় | `04-pod-prokoron/pod-bibidh.jsonl` + `-r2.jsonl` | ✅ Batch 17 + 23 সম্পন্ন | 60 |
| বাক্য প্রকরণ → বাক্য (পরিচিতি) | `05-bakyo-prokoron/bakyo-intro.jsonl` + `-r2.jsonl` | ✅ Batch 17 + 23 সম্পন্ন | 70 |
| বাক্য প্রকরণ → বাক্যের প্রকারভেদ → সরল বাক্য | `05-bakyo-prokoron/bakyo-shorol.jsonl` + `-r2.jsonl` | ✅ Batch 17 + 23 সম্পন্ন | 60 |
| বাক্য প্রকরণ → বাক্যের প্রকারভেদ → জটিল বাক্য | `05-bakyo-prokoron/bakyo-jotil.jsonl` + `-r2.jsonl` | ✅ Batch 17 + 23 সম্পন্ন | 70 |
| বাক্য প্রকরণ → বাক্যের প্রকারভেদ → যৌগিক বাক্য | `05-bakyo-prokoron/bakyo-jougik.jsonl` + `-r2.jsonl` | ✅ Batch 17 + 23 সম্পন্ন | 60 |
| বাক্য প্রকরণ → বাক্যের প্রকারভেদ → অস্তিবাচক, নেতিবাচক ও বিবৃতিমূলক | `05-bakyo-prokoron/bakyo-ostibachok-netibachok.jsonl` + `-r2.jsonl` | ✅ Batch 17 + 23 সম্পন্ন | 70 |
| বাক্য প্রকরণ → বাক্য ও উক্তির পরিবর্তন | `05-bakyo-prokoron/bakyo-o-uktir-poriborton.jsonl` + `-r2.jsonl` | ✅ Batch 17 + 23 সম্পন্ন | 70 |
| বাক্য প্রকরণ → কারক ও বিভক্তি | `05-bakyo-prokoron/karok-o-bibhokti.jsonl` + `-r2` + `-r3` | ✅ Batch 18 + 24 + R3 সম্পন্ন | 180 |
| বাক্য প্রকরণ → বাচ্য ও বাচ্যের পরিবর্তন | `05-bakyo-prokoron/bachyo-o-bachyer-poriborton.jsonl` + `-r2.jsonl` | ✅ Batch 18 + 24 সম্পন্ন | 80 |
| বাক্য প্রকরণ → যতিচিহ্ন ও যতিচিহ্নের ব্যবহার | `05-bakyo-prokoron/jotichinho-biramchinho.jsonl` + `-r2.jsonl` | ✅ Batch 18 + 24 সম্পন্ন | 80 |
| বাক্য প্রকরণ → প্রয়োগ ও অপপ্রয়োগ | `05-bakyo-prokoron/proyog-o-opoproyog.jsonl` + `-r2` + `-r3` | ✅ Batch 18 + 24 + R3 সম্পন্ন | 140 |
| বাক্য প্রকরণ → বানান ও বাক্যশুদ্ধি | `05-bakyo-prokoron/banan-o-bakyoshuddhi.jsonl` + `-r2` + `-r3` | ✅ Batch 18 + 24 + R3 সম্পন্ন | 150 |
| বাক্য প্রকরণ → ছন্দ ও অলংকার | `05-bakyo-prokoron/chhondo-o-olongkar.jsonl` + `-r2.jsonl` | ✅ Batch 18 + 24 সম্পন্ন | 80 |
| বাক্য প্রকরণ → বাক্য প্রকরণ সম্পর্কিত বিবিধ | `05-bakyo-prokoron/bakyo-bibidh.jsonl` + `-r2.jsonl` | ✅ Batch 18 + 24 সম্পন্ন | 60 |
| অর্থতত্ত্ব → বাগধারা ও প্রবাদ প্রবচন | `06-orthototto/bagdhara-o-probader-bichon.jsonl` + `-r2` + `-r3` | ✅ Batch 19 + 25 + R3 সম্পন্ন | 170 |
| অর্থতত্ত্ব → সমার্থক শব্দ/প্রতিশব্দ | `06-orthototto/shomarthok-shobdo.jsonl` + `-r2` + `-r3` | ✅ Batch 19 + 25 + R3 সম্পন্ন | 160 |
| অর্থতত্ত্ব → বিপরীতার্থক শব্দ | `06-orthototto/biporitarthok-shobdo.jsonl` + `-r2.jsonl` | ✅ Batch 19 + 25 সম্পন্ন | 100 |
| অর্থতত্ত্ব → শব্দজোড় ও প্রায় সমোচ্চারিত শব্দ | `06-orthototto/shobdojor-o-somochharito.jsonl` + `-r2.jsonl` | ✅ Batch 19 + 25 সম্পন্ন | 90 |
| অর্থতত্ত্ব → এক কথায় প্রকাশ/বাক্য সংকোচন | `06-orthototto/ek-kothay-prokash.jsonl` + `-r2` + `-r3` | ✅ Batch 19 + 25 + R3 সম্পন্ন | 160 |
| অর্থতত্ত্ব → পরিভাষা ও পারিভাষিক শব্দ | `06-orthototto/poribhasha-o-paribhashik.jsonl` + `-r2.jsonl` | ✅ Batch 19 + 25 সম্পন্ন | 90 |

**ক্যাটাগরি ২ মোট ইমপোর্টেড প্রশ্ন:** **৫,০০০টি** (`বাংলা ভাষা: ১৬০`, `ধ্বনিতত্ত্ব: ৭০০`, `শব্দ প্রকরণ: ১,৭৬০`, `পদ প্রকরণ: ৪৪০`, `বাক্য প্রকরণ: ১,১৭০`, `অর্থতত্ত্ব: ৭৭০`) — **রাউন্ড ১, রাউন্ড ২ (৫৪/৫৪ লিফ) ও রাউন্ড ৩ ফিনিশার (ব্যাচ ১৪–২৭) শতভাগ সম্পন্ন!**
**সামগ্রিক লাইভ প্রশ্নব্যাংক মোট:** **১০,০০৭টি** (`ক্যাটাগরি ১ বাংলা সাহিত্য: ৫,০০৭` + `ক্যাটাগরি ২ বাংলা ভাষা ও ব্যাকরণ: ৫,০০০`)।
