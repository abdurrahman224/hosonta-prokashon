import { useState, useRef } from 'react';
import {
  FiVideo,
  FiImage,
  FiCalendar,
  FiMapPin,
  FiChevronLeft,
  FiChevronRight,
} from 'react-icons/fi';
import achievementsData from '../../../data/achievements';

const toBn = n => n.toLocaleString('bn-BD');

const arrowClass =
  'flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-white text-dark shadow-sm ring-1 ring-dark/10 transition hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark';

function AchievementsSection() {
  const [current, setCurrent] = useState(0);
  const touchStartX = useRef(null);

  const total = achievementsData.length;

  // শেষ থেকে আবার শুরুতে ঘুরে আসবে
  const goPrev = () => setCurrent(i => (i - 1 + total) % total);
  const goNext = () => setCurrent(i => (i + 1) % total);

  const handleSliderKeys = e => {
    if (e.key === 'ArrowLeft') goPrev();
    if (e.key === 'ArrowRight') goNext();
  };

  // মোবাইলে আঙুল দিয়ে সোয়াইপ
  const handleTouchStart = e => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = e => {
    if (touchStartX.current === null) return;
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    if (diff > 50) goPrev();
    if (diff < -50) goNext();
    touchStartX.current = null;
  };

  if (total === 0) return null;

  return (
    <section className="bg-slate-50/60 px-3.5 py-8 md:px-8 md:py-14 border-y border-dark/5">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="flex flex-col items-center text-center">
          <h2 className="mt-3 font-heading text-base font-extrabold text-dark sm:text-2xl">
            আমাদের প্রাপ্তি ও অর্জন
          </h2>
          <p className="mt-2.5 max-w-2xl text-xs sm:text-sm md:text-base leading-relaxed">
            পাঠকপ্রিয়তা ও গুণগত প্রকাশনার মেলবন্ধনে হসন্ত প্রকাশনের দীর্ঘ
            পথচলার বিভিন্ন জাতীয় সম্মাননা, বইমেলার স্মৃতি এবং ভিডিও প্রতিবেদন।
          </p>
        </div>

        {/* Slider */}
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="প্রাপ্তি ও অর্জন"
          onKeyDown={handleSliderKeys}
          className="mt-8"
        >
          <div
            className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-dark/10"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div
              className="flex transition-transform duration-500 ease-out motion-reduce:transition-none"
              style={{ transform: `translateX(-${current * 100}%)` }}
            >
              {achievementsData.map((item, index) => {
                const isVideo = item.type === 'video';
                const isActive = index === current;

                return (
                  <div
                    key={item.id}
                    aria-hidden={!isActive}
                    className={`w-full shrink-0 ${isActive ? '' : 'invisible'} transition-[visibility] duration-500`}
                  >
                    <div className="group flex h-full w-full flex-col text-left md:flex-row">
                      {/* Image */}
                      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-slate-900 md:w-3/5">
                        {isVideo ? (
                          isActive ? (
                            <video
                              key={item.videoUrl}
                              src={item.videoUrl}
                              poster={item.thumbnail}
                              controls
                              playsInline
                              preload="metadata"
                              aria-label={item.title}
                              className="absolute inset-0 h-full w-full bg-black object-contain"
                            />
                          ) : (
                            <img
                              src={item.thumbnail}
                              alt={item.title}
                              loading="lazy"
                              className="absolute inset-0 h-full w-full object-cover"
                            />
                          )
                        ) : (
                          <img
                            src={item.image}
                            alt={item.title}
                            loading="lazy"
                            className="absolute inset-0 h-full w-full object-cover"
                          />
                        )}

                        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-md">
                          {isVideo ? (
                            <FiVideo className="text-red-400" />
                          ) : (
                            <FiImage className="text-amber-300" />
                          )}
                          {isVideo ? 'ভিডিও' : 'ছবি'}
                        </span>

                        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-dark/70 px-2.5 py-0.5 text-[11px] font-semibold text-primary backdrop-blur-md">
                          <FiCalendar className="text-[10px]" />
                          {item.year}
                        </span>

                      </div>

                      {/* Content */}
                      <div className="flex flex-1 flex-col justify-center p-5 md:p-8">
                        <span className="self-start rounded-full bg-primary/20 px-2.5 py-0.5 text-[11px] font-semibold text-dark">
                          {item.categoryLabel}
                        </span>

                        <h3 className="mt-3 font-heading text-base md:text-xl font-bold leading-snug text-dark line-clamp-2">
                          {item.title}
                        </h3>

                        {item.subtitle && (
                          <p className="mt-2 flex items-center gap-1 text-xs font-medium text-slate-500">
                            <FiMapPin className="shrink-0 text-slate-400" />
                            <span className="truncate">{item.subtitle}</span>
                          </p>
                        )}

                        <p className="mt-3 text-xs sm:text-sm leading-relaxed text-dark-muted line-clamp-3">
                          {item.description}
                        </p>

                        <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                          <span className="text-[11px] text-slate-400">
                            {item.date}
                          </span>
                          <span className="text-xs font-semibold text-primary-hover group-hover:underline">
                            {isVideo ? 'ভিডিও এখানে চালান' : 'ছবি'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Arrow buttons */}
          {total > 1 && (
            <div className="mt-5 flex items-center justify-center gap-5">
              <button
                type="button"
                onClick={goPrev}
                aria-label="আগেরটি"
                className={arrowClass}
              >
                <FiChevronLeft className="text-xl" />
              </button>
              <span
                aria-live="polite"
                className="min-w-16 text-center text-sm font-semibold text-slate-600"
              >
                {toBn(current + 1)} / {toBn(total)}
              </span>
              <button
                type="button"
                onClick={goNext}
                aria-label="পরেরটি"
                className={arrowClass}
              >
                <FiChevronRight className="text-xl" />
              </button>
            </div>
          )}
        </div>
      </div>

    </section>
  );
}

export default AchievementsSection;
