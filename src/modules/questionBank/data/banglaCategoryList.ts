/**
 * বাংলা বিষয়ের সম্পূর্ণ ক্যাটাগরি ও সাব-ক্যাটাগরি মাস্টার লিস্ট (Bangla Subject Category List)
 * 
 * হায়ারার্কি স্ট্রাকচার:
 * বাংলা (Subject)
 * ├── বাংলা সাহিত্য (Branch 1)
 * │   ├── বাংলা সাহিত্যের প্রাচীন যুগ
 * │   │   └── চর্যাপদ
 * │   │       └── চর্যাপদের কবিগণ
 * │   ├── বাংলা সাহিত্যের মধ্যযুগ
 * │   │   ├── মঙ্গলকাব্য
 * │   │   ├── বৈষ্ণব পদাবলী
 * │   │   ├── লোকসাহিত্য
 * │   │   ├── গীতিকা
 * │   │   └── মধ্যযুগের গুরুত্বপূর্ণ লেখকগণ
 * │   └── বাংলা সাহিত্যের আধুনিক যুগ
 * │       ├── পিএসসির ১১ জন কবি ও সাহিত্যিক
 * │       │   ├── রবীন্দ্রনাথ ঠাকুর ও রবীন্দ্রনাথ যুগ
 * │       │   ├── মাইকেল মধুসূদন দত্ত
 * │       │   ├── কাজী নজরুল ইসলাম
 * │       │   ├── ঈশ্বরচন্দ্র বিদ্যাসাগর
 * │       │   ├── বঙ্কিমচন্দ্র চট্টোপাধ্যায়
 * │       │   ├── মীর মশাররফ হোসেন
 * │       │   ├── জসীমউদ্দীন
 * │       │   └── দীনবন্ধু মিত্র, ফররুখ আহমদ ও কায়কোবাদ
 * │       ├── কল্লোল যুগ ও বাংলা সাহিত্যের পঞ্চপান্ডব
 * │       │   ├── জীবনানন্দ দাশ
 * │       │   └── বুদ্ধদেব বসু ও অন্যান্য পঞ্চপান্ডব কবি
 * │       ├── গদ্য সাহিত্যের বিকাশ (গল্প, উপন্যাস ও নাটক)
 * │       │   ├── শরৎচন্দ্র চট্টোপাধ্যায়
 * │       │   ├── প্রমথ চৌধুরী
 * │       │   ├── মানিক বন্দ্যোপাধ্যায়
 * │       │   ├── জহির রায়হান
 * │       │   ├── শামসুর রহমান
 * │       │   └── হুমায়ূন আহমেদ ও হুমায়ুন আজাদ
 * │       ├── বাংলা সাহিত্যের গুরুত্বপূর্ণ নারী লেখক
 * │       │   ├── বেগম রোকেয়া
 * │       │   ├── সুফিয়া কামাল ও সেলিনা হোসেন
 * │       │   └── অন্যান্য নারী লেখক
 * │       ├── পশ্চিমবঙ্গের গুরুত্বপূর্ণ লেখক
 * │       ├── সাহিত্যিক ছদ্মনাম, উপাধি এবং পত্রিকা
 * │       ├── ভাষা আন্দোলন ও মুক্তিযুদ্ধভিত্তিক সাহিত্য
 * │       ├── বাংলা সাহিত্যের চরিত্র, উক্তি ও সংলাপ
 * │       ├── আধুনিক যুগের অন্যান্য গুরুত্বপূর্ণ লেখক
 * │       └── উত্তর আধুনিক যুগ ও সমসাময়িক গুরুত্বপূর্ণ লেখক
 * └── বাংলা ভাষা ও ব্যাকরণ (Branch 2)
 *     ├── বাংলা ভাষা
 *     │   ├── ভাষা ও বাংলা ভাষারীতি
 *     │   └── বাংলা ব্যাকরণ ও এর আলোচ্য বিষয়
 *     ├── ধ্বনিতত্ত্ব
 *     │   ├── ধ্বনি ও বর্ণ প্রকরণ
 *     │   ├── ধ্বনির উচ্চারণ বিধি
 *     │   ├── ধনী পরিবর্তন
 *     │   ├── ণত্ব বিধান ও ষত্ব বিধান
 *     │   └── সন্ধি
 *     │       ├── স্বরসন্ধি
 *     │       ├── ব্যঞ্জন সন্ধি
 *     │       └── বিসর্গ সন্ধি
 *     ├── শব্দ প্রকরণ
 *     │   ├── শব্দের শ্রেণীবিভাগ
 *     │   │   ├── গঠনমূলক শ্রেণী
 *     │   │   ├── অর্থ মূলক শ্রেণী
 *     │   │   └── উৎস মূলক শ্রেণী
 *     │   ├── শব্দের উৎস মূল
 *     │   ├── ধাতু ও প্রত্যয়
 *     │   │   ├── কৃৎ প্রত্যয়
 *     │   │   └── তদ্ধিত প্রত্যয়
 *     │   ├── লিঙ্গ/পুরুষবাচক ও স্ত্রীবাচক শব্দ
 *     │   ├── সংখ্যাবাচক শব্দ
 *     │   ├── দ্বিরুক্ত বাচক শব্দ বা শব্দদিত
 *     │   ├── বচন
 *     │   ├── পদাশ্রিত নির্দেশক
 *     │   ├── সমাস
 *     │   │   ├── দ্বন্দ্ব সমাস
 *     │   │   ├── দিঘু সমাস
 *     │   │   ├── কর্মধারয় সমাস
 *     │   │   ├── তৎপুরুষ সমাস
 *     │   │   ├── বহুব্রীহি সমাস
 *     │   │   ├── অব্যয়ীভাব
 *     │   │   └── অন্যান্য সমাস
 *     │   ├── উপসর্গ
 *     │   └── শব্দ সম্পর্কিত অন্যান্য বিষয়
 *     ├── পদ প্রকরণ
 *     │   ├── পদ ও পদের শ্রেণীবিভাগ
 *     │   ├── বিশেষ্য, বিশেষণ, সর্বনাম ও অব্যয় পদ
 *     │   ├── ক্রিয়াপদ
 *     │   ├── ক্রিয়ার কাল ও এর প্রয়োগ
 *     │   ├── অনুসর্গ
 *     │   └── পদ সংক্রান্ত অন্যান্য বিষয়
 *     ├── বাক্য প্রকরণ
 *     │   ├── বাক্য
 *     │   ├── বাক্যের প্রকারভেদ
 *     │   │   ├── সরল বাক্য
 *     │   │   ├── জটিল বাক্য
 *     │   │   ├── যৌগিক বাক্য
 *     │   │   └── অস্তিবাচক, নেতিবাচক ও বিবৃতিমূলক
 *     │   ├── বাক্য ও উক্তির পরিবর্তন
 *     │   ├── কারক ও বিভক্তি
 *     │   ├── বাচ্য ও বাচ্যের পরিবর্তন
 *     │   ├── যতিচিহ্ন ও যতিচিহ্নের ব্যবহার
 *     │   ├── প্রয়োগ ও অপপ্রয়োগ
 *     │   ├── বানান ও বাক্যশুদ্ধি
 *     │   ├── ছন্দ ও অলংকার
 *     │   └── বাক্য প্রকরণ সম্পর্কিত বিবিধ
 *     └── অর্থ তত্ত্ব
 *         ├── বাগধারা ও প্রবাদ প্রবচন
 *         ├── সমার্থক শব্দ/প্রতিশব্দ
 *         ├── বিপরীতার্থক শব্দ
 *         ├── শব্দজোড় ও প্রায় সমোচ্চারিত শব্দ
 *         ├── এক কথায় প্রকাশ/বাক্য সংক্ষেপ
 *         └── পরিভাষা ও পারিভাষিক শব্দ
 */

export interface BanglaCategoryNode {
  id: string;
  name: string;
  slug: string;
  level: 1 | 2 | 3 | 4 | 5; // 1: Subject, 2: Branch, 3: Topic, 4: Subtopic, 5: Detailed Topic
  parentId: string | null;
  path: string[];
  sortOrder: number;
  description?: string;
  children?: BanglaCategoryNode[];
}

/**
 * Type alias for backward compatibility and boro vai recommendation
 */
export type BanglaCategoryItem = BanglaCategoryNode;

/**
 * রুট ট্রি অবজেক্ট (Hierarchical Tree representation)
 */
export const BANGLA_CATEGORY_TREE: BanglaCategoryNode = {
  id: 'bangla',
  name: 'বাংলা',
  slug: 'bangla',
  level: 1,
  parentId: null,
  path: ['বাংলা'],
  sortOrder: 1,
  description: 'বাংলা ভাষা ও সাহিত্য সম্পূর্ণ বিষয়ভিত্তিক মাস্টার ক্যাটাগরি',
  children: [
    // -------------------------------------------------------------
    // ১. বাংলা সাহিত্য (Branch 1)
    // -------------------------------------------------------------
    {
      id: 'bangla-sahitya',
      name: 'বাংলা সাহিত্য',
      slug: 'bangla-literature',
      level: 2,
      parentId: 'bangla',
      path: ['বাংলা', 'বাংলা সাহিত্য'],
      sortOrder: 1,
      description: 'বাংলা সাহিত্যের প্রাচীন, মধ্য ও আধুনিক যুগের সম্পূর্ণ সিলেবাস',
      children: [
        // ১.১ বাংলা সাহিত্যের প্রাচীন যুগ
        {
          id: 'bangla-sahitya-prachin-yug',
          name: 'বাংলা সাহিত্যের প্রাচীন যুগ',
          slug: 'ancient-era',
          level: 3,
          parentId: 'bangla-sahitya',
          path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের প্রাচীন যুগ'],
          sortOrder: 1,
          description: 'প্রাচীন যুগ (৬৫০-১২০০ খ্রিষ্টাব্দ)',
          children: [
            {
              id: 'charyapada',
              name: 'চর্যাপদ',
              slug: 'charyapada',
              level: 4,
              parentId: 'bangla-sahitya-prachin-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের প্রাচীন যুগ', 'চর্যাপদ'],
              sortOrder: 1,
              description: 'বাংলা ভাষার আদি নিদর্শন চর্যাপদ',
              children: [
                {
                  id: 'charyapada-kobigon',
                  name: 'চর্যাপদের কবিগণ',
                  slug: 'poets-of-charyapada',
                  level: 5,
                  parentId: 'charyapada',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের প্রাচীন যুগ', 'চর্যাপদ', 'চর্যাপদের কবিগণ'],
                  sortOrder: 1,
                  description: 'লুইপা, কাহ্নপা, ভুসুকুপা ও অন্যান্য চর্যাকবি',
                },
              ],
            },
          ],
        },

        // ১.২ বাংলা সাহিত্যের মধ্যযুগ
        {
          id: 'bangla-sahitya-moddho-yug',
          name: 'বাংলা সাহিত্যের মধ্যযুগ',
          slug: 'medieval-era',
          level: 3,
          parentId: 'bangla-sahitya',
          path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের মধ্যযুগ'],
          sortOrder: 2,
          description: 'মধ্যযুগ (১২০১-১৮০০ খ্রিষ্টাব্দ)',
          children: [
            {
              id: 'mongolkabbo',
              name: 'মঙ্গলকাব্য',
              slug: 'mongolkabbo',
              level: 4,
              parentId: 'bangla-sahitya-moddho-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের মধ্যযুগ', 'মঙ্গলকাব্য'],
              sortOrder: 1,
              description: 'মনসামঙ্গল, চণ্ডীমঙ্গল ও অন্নদামঙ্গল কাব্য',
            },
            {
              id: 'boishnob-podaboli',
              name: 'বৈষ্ণব পদাবলী',
              slug: 'vaishnava-padavali',
              level: 4,
              parentId: 'bangla-sahitya-moddho-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের মধ্যযুগ', 'বৈষ্ণব পদাবলী'],
              sortOrder: 2,
              description: 'বিদ্যাপতি, চণ্ডীদাস, জ্ঞানদাস ও গোবিন্দদাস',
            },
            {
              id: 'loko-sahitya',
              name: 'লোকসাহিত্য',
              slug: 'folk-literature',
              level: 4,
              parentId: 'bangla-sahitya-moddho-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের মধ্যযুগ', 'লোকসাহিত্য'],
              sortOrder: 3,
              description: 'ডাক ও খনার বচন, ছড়া ও লোকগাথা',
            },
            {
              id: 'gitika',
              name: 'গীতিকা',
              slug: 'ballads-gitika',
              level: 4,
              parentId: 'bangla-sahitya-moddho-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের মধ্যযুগ', 'গীতিকা'],
              sortOrder: 4,
              description: 'মৈমনসিংহ গীতিকা ও পূর্ববঙ্গ গীতিকা',
            },
            {
              id: 'moddho-yuger-lekhokgon',
              name: 'মধ্যযুগের গুরুত্বপূর্ণ লেখকগণ',
              slug: 'medieval-notable-authors',
              level: 4,
              parentId: 'bangla-sahitya-moddho-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের মধ্যযুগ', 'মধ্যযুগের গুরুত্বপূর্ণ লেখকগণ'],
              sortOrder: 5,
              description: 'আলাওল, শাহ মুহম্মদ সগীর, দৌলত কাজী, বড়ু চণ্ডীদাস ও ভারতচন্দ্র রায়গুণাকর',
            },
          ],
        },

        // ১.৩ বাংলা সাহিত্যের আধুনিক যুগ
        {
          id: 'bangla-sahitya-adhunik-yug',
          name: 'বাংলা সাহিত্যের আধুনিক যুগ',
          slug: 'modern-era',
          level: 3,
          parentId: 'bangla-sahitya',
          path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ'],
          sortOrder: 3,
          description: '১৮০১ থেকে বর্তমান পর্যন্ত আধুনিক যুগ',
          children: [
            {
              id: 'psc-11-kobi-o-sahittik',
              name: 'পিএসসির ১১ জন কবি ও সাহিত্যিক',
              slug: 'psc-eleven-authors',
              level: 4,
              parentId: 'bangla-sahitya-adhunik-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'পিএসসির ১১ জন কবি ও সাহিত্যিক'],
              sortOrder: 1,
              description: 'বিসিএস প্রিলিমিনারির জন্য সবচেয়ে গুরুত্বপূর্ণ ১১ জন দিকপাল সাহিত্যিক',
              children: [
                {
                  id: 'psc-rabindranath',
                  name: 'রবীন্দ্রনাথ ঠাকুর ও রবীন্দ্রনাথ যুগ',
                  slug: 'rabindranath-tagore',
                  level: 5,
                  parentId: 'psc-11-kobi-o-sahittik',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'পিএসসির ১১ জন কবি ও সাহিত্যিক', 'রবীন্দ্রনাথ ঠাকুর ও রবীন্দ্রনাথ যুগ'],
                  sortOrder: 1,
                },
                {
                  id: 'psc-madhusudan',
                  name: 'মাইকেল মধুসূদন দত্ত',
                  slug: 'michael-madhusudan-dutt',
                  level: 5,
                  parentId: 'psc-11-kobi-o-sahittik',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'পিএসসির ১১ জন কবি ও সাহিত্যিক', 'মাইকেল মধুসূদন দত্ত'],
                  sortOrder: 2,
                },
                {
                  id: 'psc-nazrul',
                  name: 'কাজী নজরুল ইসলাম',
                  slug: 'kazi-nazrul-islam',
                  level: 5,
                  parentId: 'psc-11-kobi-o-sahittik',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'পিএসসির ১১ জন কবি ও সাহিত্যিক', 'কাজী নজরুল ইসলাম'],
                  sortOrder: 3,
                },
                {
                  id: 'psc-vidyasagar',
                  name: 'ঈশ্বরচন্দ্র বিদ্যাসাগর',
                  slug: 'ishwar-chandra-vidyasagar',
                  level: 5,
                  parentId: 'psc-11-kobi-o-sahittik',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'পিএসসির ১১ জন কবি ও সাহিত্যিক', 'ঈশ্বরচন্দ্র বিদ্যাসাগর'],
                  sortOrder: 4,
                },
                {
                  id: 'psc-bankimchandra',
                  name: 'বঙ্কিমচন্দ্র চট্টোপাধ্যায়',
                  slug: 'bankim-chandra-chattopadhyay',
                  level: 5,
                  parentId: 'psc-11-kobi-o-sahittik',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'পিএসসির ১১ জন কবি ও সাহিত্যিক', 'বঙ্কিমচন্দ্র চট্টোপাধ্যায়'],
                  sortOrder: 5,
                },
                {
                  id: 'psc-mir-mosharraf',
                  name: 'মীর মশাররফ হোসেন',
                  slug: 'mir-mosharraf-hossain',
                  level: 5,
                  parentId: 'psc-11-kobi-o-sahittik',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'পিএসসির ১১ জন কবি ও সাহিত্যিক', 'মীর মশাররফ হোসেন'],
                  sortOrder: 6,
                },
                {
                  id: 'psc-jasimuddin',
                  name: 'জসীমউদ্দীন',
                  slug: 'jasimuddin',
                  level: 5,
                  parentId: 'psc-11-kobi-o-sahittik',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'পিএসসির ১১ জন কবি ও সাহিত্যিক', 'জসীমউদ্দীন'],
                  sortOrder: 7,
                },
                {
                  id: 'psc-dinabandhu-farrukh-kaikobad',
                  name: 'দীনবন্ধু মিত্র, ফররুখ আহমদ ও কায়কোবাদ',
                  slug: 'dinabandhu-farrukh-kaikobad',
                  level: 5,
                  parentId: 'psc-11-kobi-o-sahittik',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'পিএসসির ১১ জন কবি ও সাহিত্যিক', 'দীনবন্ধু মিত্র, ফররুখ আহমদ ও কায়কোবাদ'],
                  sortOrder: 8,
                },
              ],
            },
            {
              id: 'kollol-panchapandav',
              name: 'কল্লোল যুগ ও বাংলা সাহিত্যের পঞ্চপান্ডব',
              slug: 'kallol-era-panchapandav',
              level: 4,
              parentId: 'bangla-sahitya-adhunik-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'কল্লোল যুগ ও বাংলা সাহিত্যের পঞ্চপান্ডব'],
              sortOrder: 2,
              description: 'কল্লোল পত্রিকা ও তিরিশের পঞ্চপান্ডব কবি',
              children: [
                {
                  id: 'panchapandav-jibanananda',
                  name: 'জীবনানন্দ দাশ',
                  slug: 'jibanananda-das',
                  level: 5,
                  parentId: 'kollol-panchapandav',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'কল্লোল যুগ ও বাংলা সাহিত্যের পঞ্চপান্ডব', 'জীবনানন্দ দাশ'],
                  sortOrder: 1,
                },
                {
                  id: 'panchapandav-others',
                  name: 'বুদ্ধদেব বসু ও অন্যান্য পঞ্চপান্ডব কবি',
                  slug: 'buddhadeb-bose-others',
                  level: 5,
                  parentId: 'kollol-panchapandav',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'কল্লোল যুগ ও বাংলা সাহিত্যের পঞ্চপান্ডব', 'বুদ্ধদেব বসু ও অন্যান্য পঞ্চপান্ডব কবি'],
                  sortOrder: 2,
                },
              ],
            },
            {
              id: 'goddo-sahitter-bikash',
              name: 'গদ্য সাহিত্যের বিকাশ',
              slug: 'prose-development',
              level: 4,
              parentId: 'bangla-sahitya-adhunik-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'গদ্য সাহিত্যের বিকাশ'],
              sortOrder: 3,
              description: 'গল্প, উপন্যাস ও নাটকের কালজয়ী রূপকারগণ',
              children: [
                {
                  id: 'prose-sharat-chandra',
                  name: 'শরৎচন্দ্র চট্টোপাধ্যায়',
                  slug: 'sharat-chandra-chattopadhyay',
                  level: 5,
                  parentId: 'goddo-sahitter-bikash',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'গদ্য সাহিত্যের বিকাশ', 'শরৎচন্দ্র চট্টোপাধ্যায়'],
                  sortOrder: 1,
                },
                {
                  id: 'prose-promotho-choudhury',
                  name: 'প্রমথ চৌধুরী',
                  slug: 'pramatha-chaudhuri',
                  level: 5,
                  parentId: 'goddo-sahitter-bikash',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'গদ্য সাহিত্যের বিকাশ', 'প্রমথ চৌধুরী'],
                  sortOrder: 2,
                },
                {
                  id: 'prose-manik-bandyopadhyay',
                  name: 'মানিক বন্দ্যোপাধ্যায়',
                  slug: 'manik-bandyopadhyay',
                  level: 5,
                  parentId: 'goddo-sahitter-bikash',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'গদ্য সাহিত্যের বিকাশ', 'মানিক বন্দ্যোপাধ্যায়'],
                  sortOrder: 3,
                },
                {
                  id: 'prose-zahir-raihan',
                  name: 'জহির রায়হান',
                  slug: 'zahir-raihan',
                  level: 5,
                  parentId: 'goddo-sahitter-bikash',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'গদ্য সাহিত্যের বিকাশ', 'জহির রায়হান'],
                  sortOrder: 4,
                },
                {
                  id: 'prose-shamsur-rahman',
                  name: 'শামসুর রহমান',
                  slug: 'shamsur-rahman',
                  level: 5,
                  parentId: 'goddo-sahitter-bikash',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'গদ্য সাহিত্যের বিকাশ', 'শামসুর রহমান'],
                  sortOrder: 5,
                },
                {
                  id: 'prose-humayun-ahmed-azad',
                  name: 'হুমায়ূন আহমেদ ও হুমায়ুন আজাদ',
                  slug: 'humayun-ahmed-and-azad',
                  level: 5,
                  parentId: 'goddo-sahitter-bikash',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'গদ্য সাহিত্যের বিকাশ', 'হুমায়ূন আহমেদ ও হুমায়ুন আজাদ'],
                  sortOrder: 6,
                },
              ],
            },
            {
              id: 'nari-lekhok',
              name: 'বাংলা সাহিত্যের গুরুত্বপূর্ণ নারী লেখক',
              slug: 'women-authors',
              level: 4,
              parentId: 'bangla-sahitya-adhunik-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'বাংলা সাহিত্যের গুরুত্বপূর্ণ নারী লেখক'],
              sortOrder: 4,
              description: 'নারী জাগরণ ও বাংলা সাহিত্যে নারী লেখকদের অবদান',
              children: [
                {
                  id: 'women-begum-rokeya',
                  name: 'বেগম রোকেয়া',
                  slug: 'begum-rokeya',
                  level: 5,
                  parentId: 'nari-lekhok',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'বাংলা সাহিত্যের গুরুত্বপূর্ণ নারী লেখক', 'বেগম রোকেয়া'],
                  sortOrder: 1,
                },
                {
                  id: 'women-sufia-kamal-selina-hossain',
                  name: 'সুফিয়া কামাল ও সেলিনা হোসেন',
                  slug: 'sufia-kamal-selina-hossain',
                  level: 5,
                  parentId: 'nari-lekhok',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'বাংলা সাহিত্যের গুরুত্বপূর্ণ নারী লেখক', 'সুফিয়া কামাল ও সেলিনা হোসেন'],
                  sortOrder: 2,
                },
                {
                  id: 'women-others',
                  name: 'অন্যান্য নারী লেখক',
                  slug: 'other-women-authors',
                  level: 5,
                  parentId: 'nari-lekhok',
                  path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'বাংলা সাহিত্যের গুরুত্বপূর্ণ নারী লেখক', 'অন্যান্য নারী লেখক'],
                  sortOrder: 3,
                },
              ],
            },
            {
              id: 'poshchimbongo-lekhok',
              name: 'পশ্চিমবঙ্গের গুরুত্বপূর্ণ লেখক',
              slug: 'west-bengal-notable-authors',
              level: 4,
              parentId: 'bangla-sahitya-adhunik-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'পশ্চিমবঙ্গের গুরুত্বপূর্ণ লেখক'],
              sortOrder: 5,
              description: 'সুনীল গঙ্গোপাধ্যায়, শীর্ষেন্দু মুখোপাধ্যায়, মহাশ্বেতা দেবী প্রমুখ',
            },
            {
              id: 'choddonaam-upadhi-potrika',
              name: 'সাহিত্যিক ছদ্মনাম, উপাধি এবং পত্রিকা',
              slug: 'pseudonyms-titles-magazines',
              level: 4,
              parentId: 'bangla-sahitya-adhunik-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'সাহিত্যিক ছদ্মনাম, উপাধি এবং পত্রিকা'],
              sortOrder: 6,
              description: 'ঐতিহাসিক সাময়িকপত্র, সাহিত্য পত্রিকা, উপাধি ও ছদ্মনাম',
            },
            {
              id: 'bhasha-andolon-muktijuddho-sahitya',
              name: 'ভাষা আন্দোলন ও মুক্তিযুদ্ধভিত্তিক সাহিত্য',
              slug: 'language-movement-liberation-war-literature',
              level: 4,
              parentId: 'bangla-sahitya-adhunik-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'ভাষা আন্দোলন ও মুক্তিযুদ্ধভিত্তিক সাহিত্য'],
              sortOrder: 7,
              description: 'বায়ান্নর ভাষা আন্দোলন এবং একাত্তরের মুক্তিযুদ্ধ কেন্দ্রিক গল্প, উপন্যাস, কবিতা ও নাটক',
            },
            {
              id: 'choritro-ukti-songlap',
              name: 'বাংলা সাহিত্যের চরিত্র, উক্তি ও সংলাপ',
              slug: 'characters-quotes-dialogues',
              level: 4,
              parentId: 'bangla-sahitya-adhunik-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'বাংলা সাহিত্যের চরিত্র, উক্তি ও সংলাপ'],
              sortOrder: 8,
              description: 'বিখ্যাত চরিত্র (যেমন অপু, দুর্গ্যা, ফেলুদা) এবং কালজয়ী পঙ্‌ক্তি ও উক্তি',
            },
            {
              id: 'adhunik-yuger-onnanobor',
              name: 'আধুনিক যুগের অন্যান্য গুরুত্বপূর্ণ লেখক',
              slug: 'modern-era-other-prominent-authors',
              level: 4,
              parentId: 'bangla-sahitya-adhunik-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'আধুনিক যুগের অন্যান্য গুরুত্বপূর্ণ লেখক'],
              sortOrder: 9,
              description: 'আখতারুজ্জামান ইলিয়াস, শওকত ওসমান, হাসান আজিজুল হক, সৈয়দ ওয়ালীউল্লাহ্ প্রমুখ',
            },
            {
              id: 'uttor-adhunik-o-shomosamoyik',
              name: 'উত্তর আধুনিক যুগ ও সমসাময়িক গুরুত্বপূর্ণ লেখক',
              slug: 'postmodern-and-contemporary-authors',
              level: 4,
              parentId: 'bangla-sahitya-adhunik-yug',
              path: ['বাংলা', 'বাংলা সাহিত্য', 'বাংলা সাহিত্যের আধুনিক যুগ', 'উত্তর আধুনিক যুগ ও সমসাময়িক গুরুত্বপূর্ণ লেখক'],
              sortOrder: 10,
              description: 'সমসাময়িক কবি, কথাসাহিত্যিক ও প্রবন্ধকারগণ',
            },
          ],
        },
      ],
    },

    // -------------------------------------------------------------
    // ২. বাংলা ভাষা ও ব্যাকরণ (Branch 2)
    // -------------------------------------------------------------
    {
      id: 'bangla-bhasha-o-byakoron',
      name: 'বাংলা ভাষা ও ব্যাকরণ',
      slug: 'bangla-language-and-grammar',
      level: 2,
      parentId: 'bangla',
      path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ'],
      sortOrder: 2,
      description: 'ধ্বনিতত্ত্ব, শব্দ প্রকরণ, পদ, বাক্য ও অর্থতত্ত্বের পূর্ণাঙ্গ ব্যাকরণিক সিলেবাস',
      children: [
        // ২.১ বাংলা ভাষা
        {
          id: 'bangla-bhasha-intro',
          name: 'বাংলা ভাষা',
          slug: 'bangla-language-intro',
          level: 3,
          parentId: 'bangla-bhasha-o-byakoron',
          path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাংলা ভাষা'],
          sortOrder: 1,
          description: 'ভাষা, ভাষার রূপভেদ ও ব্যাকরণের আলোচ্য বিষয়',
          children: [
            {
              id: 'bhasha-o-bhashariti',
              name: 'ভাষা ও বাংলা ভাষারীতি',
              slug: 'language-and-styles',
              level: 4,
              parentId: 'bangla-bhasha-intro',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাংলা ভাষা', 'ভাষা ও বাংলা ভাষারীতি'],
              sortOrder: 1,
              description: 'সাধু, চলিত ও আঞ্চলিক ভাষারীতি',
            },
            {
              id: 'byakoron-o-alochyo-bishoy',
              name: 'বাংলা ব্যাকরণ ও এর আলোচ্য বিষয়',
              slug: 'grammar-core-domains',
              level: 4,
              parentId: 'bangla-bhasha-intro',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাংলা ভাষা', 'বাংলা ব্যাকরণ ও এর আলোচ্য বিষয়'],
              sortOrder: 2,
              description: 'ধ্বনিতত্ত্ব, রূপতত্ত্ব/শব্দতত্ত্ব, বাক্যতত্ত্ব ও অর্থতত্ত্ব',
            },
          ],
        },

        // ২.২ ধ্বনিতত্ত্ব
        {
          id: 'dhwonitotto',
          name: 'ধ্বনিতত্ত্ব',
          slug: 'phonetics-phonology',
          level: 3,
          parentId: 'bangla-bhasha-o-byakoron',
          path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'ধ্বনিতত্ত্ব'],
          sortOrder: 2,
          description: 'ধ্বনি, বর্ণ, উচ্চারণ, পরিবর্তন, ণত্ব/ষত্ব বিধান এবং সন্ধি',
          children: [
            {
              id: 'dhwoni-o-borno-prokoron',
              name: 'ধ্বনি ও বর্ণ প্রকরণ',
              slug: 'phones-and-letters',
              level: 4,
              parentId: 'dhwonitotto',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'ধ্বনিতত্ত্ব', 'ধ্বনি ও বর্ণ প্রকরণ'],
              sortOrder: 1,
              description: 'স্বরবর্ণ, ব্যঞ্জনবর্ণ, মাত্রাহীন, অর্ধমাত্রা ও পূর্ণমাত্রার বর্ণ',
            },
            {
              id: 'dhwonir-uchharon-bidhi',
              name: 'ধ্বনির উচ্চারণ বিধি',
              slug: 'pronunciation-rules',
              level: 4,
              parentId: 'dhwonitotto',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'ধ্বনিতত্ত্ব', 'ধ্বনির উচ্চারণ বিধি'],
              sortOrder: 2,
              description: 'উচ্চারণের স্থান অনুযায়ী বর্ণের বিভাজন (কণ্ঠ্য, তালব্য, মূর্ধন্য, দন্ত্য, ওষ্ঠ্য)',
            },
            {
              id: 'dhwoni-poriborton',
              name: 'ধনী পরিবর্তন',
              slug: 'sound-changes',
              level: 4,
              parentId: 'dhwonitotto',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'ধ্বনিতত্ত্ব', 'ধনী পরিবর্তন'],
              sortOrder: 3,
              description: 'স্বরভক্তি, স্বরসঙ্গতি, অপিনিহিতি, অভিশ্রুতি, বিষমীভবন ইত্যাদি',
            },
            {
              id: 'notwo-o-shotwo-bidhan',
              name: 'ণত্ব বিধান ও ষত্ব বিধান',
              slug: 'natwa-satwa-rules',
              level: 4,
              parentId: 'dhwonitotto',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'ধ্বনিতত্ত্ব', 'ণত্ব বিধান ও ষত্ব বিধান'],
              sortOrder: 4,
              description: 'ণ এবং ষ ব্যবহারের সুনির্দিষ্ট ব্যাকরণিক নিয়ম',
            },
            {
              id: 'shondhi',
              name: 'সন্ধি',
              slug: 'sandhi',
              level: 4,
              parentId: 'dhwonitotto',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'ধ্বনিতত্ত্ব', 'সন্ধি'],
              sortOrder: 5,
              description: 'ধ্বনির মিলন ও সন্ধির প্রকারভেদ',
              children: [
                {
                  id: 'shondhi-sworo',
                  name: 'স্বরসন্ধি',
                  slug: 'vowel-sandhi',
                  level: 5,
                  parentId: 'shondhi',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'ধ্বনিতত্ত্ব', 'সন্ধি', 'স্বরসন্ধি'],
                  sortOrder: 1,
                },
                {
                  id: 'shondhi-byanjon',
                  name: 'ব্যঞ্জন সন্ধি',
                  slug: 'consonant-sandhi',
                  level: 5,
                  parentId: 'shondhi',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'ধ্বনিতত্ত্ব', 'সন্ধি', 'ব্যঞ্জন সন্ধি'],
                  sortOrder: 2,
                },
                {
                  id: 'shondhi-bisorgo',
                  name: 'বিসর্গ সন্ধি',
                  slug: 'visarga-sandhi',
                  level: 5,
                  parentId: 'shondhi',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'ধ্বনিতত্ত্ব', 'সন্ধি', 'বিসর্গ সন্ধি'],
                  sortOrder: 3,
                },
              ],
            },
          ],
        },

        // ২.৩ শব্দ প্রকরণ
        {
          id: 'shobdo-prokoron',
          name: 'শব্দ প্রকরণ',
          slug: 'morphology-words',
          level: 3,
          parentId: 'bangla-bhasha-o-byakoron',
          path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ'],
          sortOrder: 3,
          description: 'শব্দের শ্রেণিবিভাগ, প্রত্যয়, সমাস, লিঙ্গ, সংখ্যা ও উপসর্গ',
          children: [
            {
              id: 'shobder-shrenibibhag',
              name: 'শব্দের শ্রেণীবিভাগ',
              slug: 'word-classification',
              level: 4,
              parentId: 'shobdo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'শব্দের শ্রেণীবিভাগ'],
              sortOrder: 1,
              description: 'গঠনমূলক, অর্থমূলক এবং উৎসমূলক বিভাজন',
              children: [
                {
                  id: 'shobdo-gothonmulok',
                  name: 'গঠনমূলক শ্রেণী',
                  slug: 'structural-classification',
                  level: 5,
                  parentId: 'shobder-shrenibibhag',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'শব্দের শ্রেণীবিভাগ', 'গঠনমূলক শ্রেণী'],
                  sortOrder: 1,
                  description: 'মৌলিক ও সাধিত শব্দ',
                },
                {
                  id: 'shobdo-orthomulok',
                  name: 'অর্থ মূলক শ্রেণী',
                  slug: 'semantic-classification',
                  level: 5,
                  parentId: 'shobder-shrenibibhag',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'শব্দের শ্রেণীবিভাগ', 'অর্থ মূলক শ্রেণী'],
                  sortOrder: 2,
                  description: 'যৌগিক, রূঢ় বা রূঢ়ি ও যোগরূঢ় শব্দ',
                },
                {
                  id: 'shobdo-utshomulok',
                  name: 'উৎস মূলক শ্রেণী',
                  slug: 'origin-classification',
                  level: 5,
                  parentId: 'shobder-shrenibibhag',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'শব্দের শ্রেণীবিভাগ', 'উৎস মূলক শ্রেণী'],
                  sortOrder: 3,
                  description: 'তৎসম, অর্ধ-তৎসম, তদ্ভব, দেশি ও বিদেশি শব্দ',
                },
              ],
            },
            {
              id: 'shobder-utsho-mul',
              name: 'শব্দের উৎস মূল',
              slug: 'word-etymology',
              level: 4,
              parentId: 'shobdo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'শব্দের উৎস মূল'],
              sortOrder: 2,
              description: 'আরবি, ফারসি, পর্তুগিজ, তুর্কি ও ইংরেজি শব্দভাণ্ডার',
            },
            {
              id: 'dhatu-o-prottoy',
              name: 'ধাতু ও প্রত্যয়',
              slug: 'roots-and-suffixes',
              level: 4,
              parentId: 'shobdo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'ধাতু ও প্রত্যয়'],
              sortOrder: 3,
              description: 'ধাতু এবং কৃৎ ও তদ্ধিত প্রত্যয়ের নিয়মাবলী',
              children: [
                {
                  id: 'prottoy-krit',
                  name: 'কৃৎ প্রত্যয়',
                  slug: 'krit-pratyaya',
                  level: 5,
                  parentId: 'dhatu-o-prottoy',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'ধাতু ও প্রত্যয়', 'কৃৎ প্রত্যয়'],
                  sortOrder: 1,
                },
                {
                  id: 'prottoy-toddhit',
                  name: 'তদ্ধিত প্রত্যয়',
                  slug: 'taddhit-pratyaya',
                  level: 5,
                  parentId: 'dhatu-o-prottoy',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'ধাতু ও প্রত্যয়', 'তদ্ধিত প্রত্যয়'],
                  sortOrder: 2,
                },
              ],
            },
            {
              id: 'lingo-gender',
              name: 'লিঙ্গ/পুরুষবাচক ও স্ত্রীবাচক শব্দ',
              slug: 'gender-words',
              level: 4,
              parentId: 'shobdo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'লিঙ্গ/পুরুষবাচক ও স্ত্রীবাচক শব্দ'],
              sortOrder: 4,
              description: 'পুংলিঙ্গ, স্ত্রীলিঙ্গ, উভয়লিঙ্গ ও ক্লীবলিঙ্গ',
            },
            {
              id: 'songkhyabachok-shobdo',
              name: 'সংখ্যাবাচক শব্দ',
              slug: 'numeral-words',
              level: 4,
              parentId: 'shobdo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'সংখ্যাবাচক শব্দ'],
              sortOrder: 5,
              description: 'অঙ্কবাচক, পরিমাণবাচক, ক্রমবাচক/পূরণবাচক ও তারিখবাচক',
            },
            {
              id: 'dwirukto-bachok-shobdo',
              name: 'দ্বিরুক্ত বাচক শব্দ বা শব্দদিত',
              slug: 'reduplicated-words',
              level: 4,
              parentId: 'shobdo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'দ্বিরুক্ত বাচক শব্দ বা শব্দদিত'],
              sortOrder: 6,
              description: 'শব্দের দ্বিরুক্তি ও পদের দ্বিরুক্তি',
            },
            {
              id: 'bochon-numbers',
              name: 'বচন',
              slug: 'grammatical-number',
              level: 4,
              parentId: 'shobdo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'বচন'],
              sortOrder: 7,
              description: 'একবচন ও বহুবচন এবং এদের প্রয়োগরীতি',
            },
            {
              id: 'podashrito-nirdeshok',
              name: 'পদাশ্রিত নির্দেশক',
              slug: 'definite-articles-particles',
              level: 4,
              parentId: 'shobdo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'পদাশ্রিত নির্দেশক'],
              sortOrder: 8,
              description: 'টা, টি, খানা, খানি, গাছা, গাছি ইত্যাদি নির্দেশক',
            },
            {
              id: 'shomash',
              name: 'সমাস',
              slug: 'samasa-compounds',
              level: 4,
              parentId: 'shobdo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'সমাস'],
              sortOrder: 9,
              description: 'সমাস ও ব্যাসবাক্য নির্ণয়',
              children: [
                {
                  id: 'shomash-dwondwo',
                  name: 'দ্বন্দ্ব সমাস',
                  slug: 'dwandwa-samasa',
                  level: 5,
                  parentId: 'shomash',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'সমাস', 'দ্বন্দ্ব সমাস'],
                  sortOrder: 1,
                },
                {
                  id: 'shomash-digu',
                  name: 'দিঘু সমাস',
                  slug: 'dvigu-samasa',
                  level: 5,
                  parentId: 'shomash',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'সমাস', 'দিঘু সমাস'],
                  sortOrder: 2,
                },
                {
                  id: 'shomash-kormodharoy',
                  name: 'কর্মধারয় সমাস',
                  slug: 'karmadharaya-samasa',
                  level: 5,
                  parentId: 'shomash',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'সমাস', 'কর্মধারয় সমাস'],
                  sortOrder: 3,
                },
                {
                  id: 'shomash-totpurush',
                  name: 'তৎপুরুষ সমাস',
                  slug: 'tatpurusha-samasa',
                  level: 5,
                  parentId: 'shomash',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'সমাস', 'তৎপুরুষ সমাস'],
                  sortOrder: 4,
                },
                {
                  id: 'shomash-bohubrihi',
                  name: 'বহুব্রীহি সমাস',
                  slug: 'bahuvrihi-samasa',
                  level: 5,
                  parentId: 'shomash',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'সমাস', 'বহুব্রীহি সমাস'],
                  sortOrder: 5,
                },
                {
                  id: 'shomash-obboyibhab',
                  name: 'অব্যয়ীভাব',
                  slug: 'avyayibhava-samasa',
                  level: 5,
                  parentId: 'shomash',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'সমাস', 'অব্যয়ীভাব'],
                  sortOrder: 6,
                },
                {
                  id: 'shomash-onnyanno',
                  name: 'অন্যান্য সমাস',
                  slug: 'other-samasa',
                  level: 5,
                  parentId: 'shomash',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'সমাস', 'অন্যান্য সমাস'],
                  sortOrder: 7,
                  description: 'প্রাদি সমাস, নিত্য সমাস ও অলুক সমাস',
                },
              ],
            },
            {
              id: 'uposorgo',
              name: 'উপসর্গ',
              slug: 'prefixes-upasarga',
              level: 4,
              parentId: 'shobdo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'উপসর্গ'],
              sortOrder: 10,
              description: 'বাংলা, সংস্কৃত ও বিদেশি উপসর্গ',
            },
            {
              id: 'shobdo-bibidh',
              name: 'শব্দ সম্পর্কিত অন্যান্য বিষয়',
              slug: 'words-miscellaneous',
              level: 4,
              parentId: 'shobdo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'শব্দ প্রকরণ', 'শব্দ সম্পর্কিত অন্যান্য বিষয়'],
              sortOrder: 11,
              description: 'শব্দের বিভিন্ন গঠনমূলক ও প্রয়োগগত দিক',
            },
          ],
        },

        // ২.৪ পদ প্রকরণ
        {
          id: 'pod-prokoron',
          name: 'পদ প্রকরণ',
          slug: 'parts-of-speech',
          level: 3,
          parentId: 'bangla-bhasha-o-byakoron',
          path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'পদ প্রকরণ'],
          sortOrder: 4,
          description: 'পদের প্রকারভেদ, কার্যাবলি ও প্রয়োগরীতি',
          children: [
            {
              id: 'pod-o-shrenibibhag',
              name: 'পদ ও পদের শ্রেণীবিভাগ',
              slug: 'classification-of-parts-of-speech',
              level: 4,
              parentId: 'pod-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'পদ প্রকরণ', 'পদ ও পদের শ্রেণীবিভাগ'],
              sortOrder: 1,
              description: 'সব্যয় পদ ও অব্যয় পদ',
            },
            {
              id: 'bisheshyo-bisheson-shorbonam-obboy',
              name: 'বিশেষ্য, বিশেষণ, সর্বনাম ও অব্যয় পদ',
              slug: 'noun-adjective-pronoun-conjunction',
              level: 4,
              parentId: 'pod-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'পদ প্রকরণ', 'বিশেষ্য, বিশেষণ, সর্বনাম ও অব্যয় পদ'],
              sortOrder: 2,
              description: 'চারটি প্রধান পদের পুঙ্খানুপুঙ্খ বিবরণ',
            },
            {
              id: 'kriyapod',
              name: 'ক্রিয়াপদ',
              slug: 'verbs',
              level: 4,
              parentId: 'pod-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'পদ প্রকরণ', 'ক্রিয়াপদ'],
              sortOrder: 3,
              description: 'সমাপিকা, অসমাপিকা, সকর্মক, অকর্মক, প্রযোজক ও যৌগিক ক্রিয়া',
            },
            {
              id: 'kriyar-kal-o-proyog',
              name: 'ক্রিয়ার কাল ও এর প্রয়োগ',
              slug: 'tense-and-verb-usage',
              level: 4,
              parentId: 'pod-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'পদ প্রকরণ', 'ক্রিয়ার কাল ও এর প্রয়োগ'],
              sortOrder: 4,
              description: 'বর্তমান, অতীত, ভবিষ্যৎ ও তাদের উপবিভাগ',
            },
            {
              id: 'onushargo',
              name: 'অনুসর্গ',
              slug: 'postpositions',
              level: 4,
              parentId: 'pod-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'পদ প্রকরণ', 'অনুসর্গ'],
              sortOrder: 5,
              description: 'কর্মপ্রবচনীয় বা অনুসর্গের ব্যবহার',
            },
            {
              id: 'pod-bibidh',
              name: 'পদ সংক্রান্ত অন্যান্য বিষয়',
              slug: 'parts-of-speech-misc',
              level: 4,
              parentId: 'pod-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'পদ প্রকরণ', 'পদ সংক্রান্ত অন্যান্য বিষয়'],
              sortOrder: 6,
            },
          ],
        },

        // ২.৫ বাক্য প্রকরণ
        {
          id: 'bakyo-prokoron',
          name: 'বাক্য প্রকরণ',
          slug: 'syntax-sentences',
          level: 3,
          parentId: 'bangla-bhasha-o-byakoron',
          path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাক্য প্রকরণ'],
          sortOrder: 5,
          description: 'বাক্যরীতি, পরিবর্তন, কারক ও বিভক্তি, বাচ্য, বিরামচিহ্ন ও শুদ্ধিকরণ',
          children: [
            {
              id: 'bakyo-intro',
              name: 'বাক্য',
              slug: 'sentence-concept',
              level: 4,
              parentId: 'bakyo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাক্য প্রকরণ', 'বাক্য'],
              sortOrder: 1,
              description: 'বাক্যের গুণাবলী (আকাঙ্ক্ষা, আসত্তি, যোগ্যতা)',
            },
            {
              id: 'bakyer-prokarbhed',
              name: 'বাক্যের প্রকারভেদ',
              slug: 'sentence-types',
              level: 4,
              parentId: 'bakyo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাক্য প্রকরণ', 'বাক্যের প্রকারভেদ'],
              sortOrder: 2,
              description: 'গঠন ও অর্থ অনুযায়ী বাক্যের প্রকারভেদ',
              children: [
                {
                  id: 'bakyo-shorol',
                  name: 'সরল বাক্য',
                  slug: 'simple-sentence',
                  level: 5,
                  parentId: 'bakyer-prokarbhed',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাক্য প্রকরণ', 'বাক্যের প্রকারভেদ', 'সরল বাক্য'],
                  sortOrder: 1,
                },
                {
                  id: 'bakyo-jotil',
                  name: 'জটিল বাক্য',
                  slug: 'complex-sentence',
                  level: 5,
                  parentId: 'bakyer-prokarbhed',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাক্য প্রকরণ', 'বাক্যের প্রকারভেদ', 'জটিল বাক্য'],
                  sortOrder: 2,
                },
                {
                  id: 'bakyo-jougik',
                  name: 'যৌগিক বাক্য',
                  slug: 'compound-sentence',
                  level: 5,
                  parentId: 'bakyer-prokarbhed',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাক্য প্রকরণ', 'বাক্যের প্রকারভেদ', 'যৌগিক বাক্য'],
                  sortOrder: 3,
                },
                {
                  id: 'bakyo-ostibachok-netibachok',
                  name: 'অস্তিবাচক, নেতিবাচক ও বিবৃতিমূলক',
                  slug: 'affirmative-negative-assertive',
                  level: 5,
                  parentId: 'bakyer-prokarbhed',
                  path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাক্য প্রকরণ', 'বাক্যের প্রকারভেদ', 'অস্তিবাচক, নেতিবাচক ও বিবৃতিমূলক'],
                  sortOrder: 4,
                },
              ],
            },
            {
              id: 'bakyo-o-uktir-poriborton',
              name: 'বাক্য ও উক্তির পরিবর্তন',
              slug: 'sentence-narration-transformation',
              level: 4,
              parentId: 'bakyo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাক্য প্রকরণ', 'বাক্য ও উক্তির পরিবর্তন'],
              sortOrder: 3,
              description: 'প্রত্যক্ষ ও পরোক্ষ উক্তি পরিবর্তন',
            },
            {
              id: 'karok-o-bibhokti',
              name: 'কারক ও বিভক্তি',
              slug: 'case-and-inflection',
              level: 4,
              parentId: 'bakyo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাক্য প্রকরণ', 'কারক ও বিভক্তি'],
              sortOrder: 4,
              description: 'কর্তা, কর্ম, করণ, সম্প্রদান, অপাদান ও অধিকরণ কারক',
            },
            {
              id: 'bachyo-o-bachyer-poriborton',
              name: 'বাচ্য ও বাচ্যের পরিবর্তন',
              slug: 'voice-change',
              level: 4,
              parentId: 'bakyo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাক্য প্রকরণ', 'বাচ্য ও বাচ্যের পরিবর্তন'],
              sortOrder: 5,
              description: 'কর্তৃবাচ্য, কর্মবাচ্য, ভাববাচ্য ও কর্মকর্তৃবাচ্য',
            },
            {
              id: 'jotichinho-biramchinho',
              name: 'যতিচিহ্ন ও যতিচিহ্নের ব্যবহার',
              slug: 'punctuation-marks',
              level: 4,
              parentId: 'bakyo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাক্য প্রকরণ', 'যতিচিহ্ন ও যতিচিহ্নের ব্যবহার'],
              sortOrder: 6,
              description: 'কমা, সেমিকোলন, দাঁড়ি, কোলন ও ড্যাশের বিরতিকাল ও নিয়ম',
            },
            {
              id: 'proyog-o-opoproyog',
              name: 'প্রয়োগ ও অপপ্রয়োগ',
              slug: 'correct-usage-and-misuse',
              level: 4,
              parentId: 'bakyo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাক্য প্রকরণ', 'প্রয়োগ ও অপপ্রয়োগ'],
              sortOrder: 7,
              description: 'শব্দ ও বাক্যের অশুদ্ধি বর্জন',
            },
            {
              id: 'banan-o-bakyoshuddhi',
              name: 'বানান ও বাক্যশুদ্ধি',
              slug: 'spelling-and-sentence-correction',
              level: 4,
              parentId: 'bakyo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাক্য প্রকরণ', 'বানান ও বাক্যশুদ্ধি'],
              sortOrder: 8,
              description: 'বাংলা একাডেমি প্রমিত বানানরীতি ও বাক্যশুদ্ধি',
            },
            {
              id: 'chhondo-o-olongkar',
              name: 'ছন্দ ও অলংকার',
              slug: 'rhythm-and-rhetoric',
              level: 4,
              parentId: 'bakyo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাক্য প্রকরণ', 'ছন্দ ও অলংকার'],
              sortOrder: 9,
              description: 'অক্ষরবৃত্ত, মাত্রাবৃত্ত, স্বরবৃত্ত ছন্দ ও অনুপ্রাস, উপমা',
            },
            {
              id: 'bakyo-bibidh',
              name: 'বাক্য প্রকরণ সম্পর্কিত বিবিধ',
              slug: 'syntax-miscellaneous',
              level: 4,
              parentId: 'bakyo-prokoron',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'বাক্য প্রকরণ', 'বাক্য প্রকরণ সম্পর্কিত বিবিধ'],
              sortOrder: 10,
            },
          ],
        },

        // ২.৬ অর্থ তত্ত্ব
        {
          id: 'orthototto',
          name: 'অর্থ তত্ত্ব',
          slug: 'semantics-vocabulary',
          level: 3,
          parentId: 'bangla-bhasha-o-byakoron',
          path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'অর্থ তত্ত্ব'],
          sortOrder: 6,
          description: 'বাগধারা, সমার্থক, বিপরীতার্থক শব্দ, পারিভাষিক শব্দ ও সংক্ষেপণ',
          children: [
            {
              id: 'bagdhara-o-probader-bichon',
              name: 'বাগধারা ও প্রবাদ প্রবচন',
              slug: 'idioms-and-proverbs',
              level: 4,
              parentId: 'orthototto',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'অর্থ তত্ত্ব', 'বাগধারা ও প্রবাদ প্রবচন'],
              sortOrder: 1,
              description: 'গুরুত্বপূর্ণ বাংলা বাগধারা ও প্রবাদ-প্রবচনসমূহ',
            },
            {
              id: 'shomarthok-shobdo',
              name: 'সমার্থক শব্দ/প্রতিশব্দ',
              slug: 'synonyms',
              level: 4,
              parentId: 'orthototto',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'অর্থ তত্ত্ব', 'সমার্থক শব্দ/প্রতিশব্দ'],
              sortOrder: 2,
              description: 'শব্দের বিভিন্ন প্রতিশব্দ ও অর্থের সূক্ষ্মতা',
            },
            {
              id: 'biporitarthok-shobdo',
              name: 'বিপরীতার্থক শব্দ',
              slug: 'antonyms',
              level: 4,
              parentId: 'orthototto',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'অর্থ তত্ত্ব', 'বিপরীতার্থক শব্দ'],
              sortOrder: 3,
              description: 'বিপরীত অর্থ প্রকাশক শব্দমালা',
            },
            {
              id: 'shobdojor-o-somochharito',
              name: 'শব্দজোড় ও প্রায় সমোচ্চারিত শব্দ',
              slug: 'word-pairs-and-homophones',
              level: 4,
              parentId: 'orthototto',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'অর্থ তত্ত্ব', 'শব্দজোড় ও প্রায় সমোচ্চারিত শব্দ'],
              sortOrder: 4,
              description: 'উচ্চারণ এক কিন্তু অর্থ ভিন্ন এমন শব্দযুগল',
            },
            {
              id: 'ek-kothay-prokash',
              name: 'এক কথায় প্রকাশ/বাক্য সংক্ষেপ',
              slug: 'one-word-substitution',
              level: 4,
              parentId: 'orthototto',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'অর্থ তত্ত্ব', 'এক কথায় প্রকাশ/বাক্য সংক্ষেপ'],
              sortOrder: 5,
              description: 'বাক্য বা বাক্যাংশকে এক শব্দে রূপান্তর',
            },
            {
              id: 'poribhasha-o-paribhashik',
              name: 'পরিভাষা ও পারিভাষিক শব্দ',
              slug: 'terminology-paribhasha',
              level: 4,
              parentId: 'orthototto',
              path: ['বাংলা', 'বাংলা ভাষা ও ব্যাকরণ', 'অর্থ তত্ত্ব', 'পরিভাষা ও পারিভাষিক শব্দ'],
              sortOrder: 6,
              description: 'ইংরেজি ও আন্তর্জাতিক পরিভাষার বাংলা প্রতিশব্দ',
            },
          ],
        },
      ],
    },
  ],
};

/**
 * সকল ক্যাটাগরির ফ্ল্যাট লিস্ট (Flat array with recursive traversal)
 * সহজেই ফিল্টারিং, সার্চিং এবং ড্রপডাউন/মেন্যুর জন্য ব্যবহার করা যাবে।
 */
export function flattenCategoryTree(node: BanglaCategoryNode): BanglaCategoryNode[] {
  const result: BanglaCategoryNode[] = [{ ...node, children: undefined }];
  if (node.children && node.children.length > 0) {
    for (const child of node.children) {
      result.push(...flattenCategoryTree(child));
    }
  }
  return result;
}

export const BANGLA_CATEGORY_FLAT_LIST: BanglaCategoryNode[] = flattenCategoryTree(BANGLA_CATEGORY_TREE);

/**
 * আইডি অনুযায়ী দ্রুত ক্যাটাগরি খোঁজার ম্যাপ (Lookup Map by ID)
 */
export const BANGLA_CATEGORY_BY_ID_MAP: Record<string, BanglaCategoryNode> = BANGLA_CATEGORY_FLAT_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, BanglaCategoryNode>
);

/**
 * নাম অনুযায়ী দ্রুত ক্যাটাগরি খোঁজার ম্যাপ (Lookup Map by Name)
 */
export const BANGLA_CATEGORY_BY_NAME_MAP: Record<string, BanglaCategoryNode> = BANGLA_CATEGORY_FLAT_LIST.reduce(
  (acc, item) => {
    acc[item.name] = item;
    return acc;
  },
  {} as Record<string, BanglaCategoryNode>
);

/**
 * হেল্পার ফাংশন: আইডি দিয়ে ক্যাটাগরি বা সাবক্যাটাগরি পাওয়ার পদ্ধতি
 */
export function getBanglaCategoryById(id: string): BanglaCategoryNode | undefined {
  return BANGLA_CATEGORY_BY_ID_MAP[id];
}

/**
 * হেল্পার ফাংশন: কোনো ক্যাটাগরির সরাসরি চাইল্ড সাবক্যাটাগরিগুলো পাওয়া
 */
export function getBanglaChildrenCategories(parentId: string): BanglaCategoryNode[] {
  return BANGLA_CATEGORY_FLAT_LIST.filter((item) => item.parentId === parentId);
}

/**
 * হেল্পার ফাংশন: কোনো ক্যাটাগরির সমস্ত সাব-ক্যাটাগরির আইডি সংগ্রহ (All descendant IDs)
 */
export function getBanglaAllDescendantIds(parentId: string): string[] {
  const ids: string[] = [];
  function collect(pid: string) {
    const children = getBanglaChildrenCategories(pid);
    for (const child of children) {
      ids.push(child.id);
      collect(child.id);
    }
  }
  collect(parentId);
  return ids;
}

/**
 * হেল্পার ফাংশন: ফুল ব্রেডক্রাম্ব বা পাথ (যেমন: "বাংলা > বাংলা সাহিত্য > প্রাচীন যুগ > চর্যাপদ")
 */
export function getBanglaCategoryBreadcrumbs(id: string): string[] {
  const item = BANGLA_CATEGORY_BY_ID_MAP[id];
  return item ? item.path : [];
}

/**
 * হেল্পার ফাংশন: সার্চ বা ফিল্টার
 */
export function searchBanglaCategories(query: string): BanglaCategoryNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return BANGLA_CATEGORY_FLAT_LIST;
  return BANGLA_CATEGORY_FLAT_LIST.filter(
    (item) => item.name.toLowerCase().includes(q) || (item.description && item.description.toLowerCase().includes(q))
  );
}
