import achievementImage from '../assets/Islamic-Foundation.jpeg';
import achievementVideo from '../assets/Hosonta7.mp4';

const achievements = [
  {
    id: 1,
    type: 'image',
    category: 'awards',
    categoryLabel: 'সম্মাননা স্মারক',
    title: 'ইসলামী বইমেলা ২০২৬-এ বিক্রয় ও সম্মাননা স্মারক',
    subtitle: 'ইসলামিক ফাউন্ডেশন ইসলামী বইমেলা, ঢাকা',
    year: '২০২৬',
    date: 'ফেব্রুয়ারি ২০২৬',
    image: achievementImage,
    description:
      'ইসলামিকউন্ডেশন বিশ্ব ইসলামীমেলা ২০২৫-একদের অভূতপূর্ব সাড়া, জানার বই বিক্রয় ও পাঠনন্দন স্টলিপিন ফাইলের জন্য হসন্ত প্রকাশকে প্রদান করা হয় বিশেষ সম্মাননা স্মারক।',
  },
  {
    id: 2,
    type: 'video',
    category: 'videos',
    categoryLabel: 'ভিডিও প্রতিবেদন',
    title: 'হসন্ত প্রকাশন: বইয়ের সংগ্রহ ও ডিসপ্লে শোকেস',
    subtitle: 'প্রকাশনা স্টল ও বুক ডিসপ্লে ঝলক',
    year: '২০২৫',
    date: 'ফেব্রুয়ারি ২০২৫',
    // duration: '০০:৪৩',
    thumbnail: achievementImage,
    videoUrl: achievementVideo,
    description:
      'হসন্ত প্রকাশনের স্টলে সাজানো ইসলামিক ও সমসাময়িক বইয়ের সমাহার, কমলা-কালো থিমের শেলফ এবং ডিসপ্লে টেবিলের সংক্ষিপ্ত ভিডিও ঝলক।',
  },

  // {
  //   id: 3,
  //   type: 'image',
  //   category: 'awards',
  //   categoryLabel: 'সেরা প্রচ্ছদ',
  //   title: 'জাতীয় সাহিত্য ফোরামের শ্রেষ্ঠ প্রচ্ছদ ও মুদ্রণ স্মারক ২০২৪',
  //   subtitle: 'জাতীয় জাদুঘর মিলনায়তন',
  //   year: '২০২৪',
  //   date: 'ডিসেম্বর ২০২৪',
  //   image:
  //     'https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&w=1200&q=80',
  //   description:
  //     'সমকালীন উপন্যাস ও প্রবন্ধগ্রন্থের নান্দনিক প্রচ্ছদ পরিকল্পনা ও আন্তর্জাতিক মানের বাঁধাই-এর জন্য এই সম্মাননা লাভ করে হসন্ত প্রকাশন।',
  // },
  // {
  //   id: 4,
  //   type: 'video',
  //   category: 'events',
  //   categoryLabel: 'মোড়ক উন্মোচন',
  //   title: '১০টি নতুন বইয়ের জমকালো মোড়ক উন্মোচন ও সাহিত্য আড্ডা',
  //   subtitle: 'শীর্ষস্থানীয় লেখকদের মিলনমেলা',
  //   year: '২০২৪',
  //   date: 'অক্টোবর ২০২৪',
  //   duration: '০৪:১৫',
  //   thumbnail:
  //     'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1200&q=80',
  //   videoUrl: 'https://www.youtube.com/embed/ScMzIvxBSi4?autoplay=1',
  //   description:
  //     'দেশের প্রখ্যাত কবি, সাহিত্যিক ও গবেষকদের উপস্থিতিতে একযোগে হসন্ত প্রকাশনের ১০টি নতুন গ্রন্থের মোড়ক উন্মোচন ও অন্তরঙ্গ সাহিত্য আড্ডার বিশেষ মুহূর্তসমূহ।',
  // },
  // {
  //   id: 5,
  //   type: 'image',
  //   category: 'events',
  //   categoryLabel: 'আন্তর্জাতিক বইমেলা',
  //   title: 'আন্তর্জাতিক সাহিত্য উৎসবে হসন্ত প্রকাশনের বিশেষ অংশগ্রহণ',
  //   subtitle: 'আন্তর্জাতিক অঙ্গনে বাংলা সাহিত্য',
  //   year: '২০২৪',
  //   date: 'সেপ্টেম্বর ২০২৪',
  //   image:
  //     'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80',
  //   description:
  //     'আন্তর্জাতিক বইমেলায় বিশ্বদরবারে বাংলা ভাষার নির্বাচিত অনুবাদ গ্রন্থ ও ক্ল্যাসিক সাহিত্য উপস্থাপন এবং আয়োজক কমিটির বিশেষ সম্মাননা স্মারক অর্জন।',
  // },
  // {
  //   id: 6,
  //   type: 'video',
  //   category: 'videos',
  //   categoryLabel: 'লেখক সাক্ষাৎকার',
  //   title: 'একুশে পদকপ্রাপ্ত প্রবীণ সাহিত্যিকদের নিয়ে বিশেষ আলোচনা',
  //   subtitle: 'হসন্ত প্রকাশন স্টুডিও সেশন',
  //   year: '২০২৩',
  //   date: 'নভেম্বর ২০২৩',
  //   duration: '০৫:০৫',
  //   thumbnail:
  //     'https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=1200&q=80',
  //   videoUrl: 'https://www.youtube.com/embed/ScMzIvxBSi4?autoplay=1',
  //   description:
  //     'হসন্ত প্রকাশন থেকে প্রকাশিত গ্রন্থসমূহের সৃষ্টিপ্রক্রিয়া, সাহিত্যের ভবিষ্যৎ ও তরুণ পাঠকদের উদ্দেশে গুণী লেখকদের বিশেষ স্মৃতিচারণ ও অনুপ্রেরণামূলক কথামালা।',
  // },
];

export default achievements;
