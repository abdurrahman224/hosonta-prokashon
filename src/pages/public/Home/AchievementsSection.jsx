import { useState, useEffect, useRef } from 'react';
import {
  FiPlay,
  FiMaximize2,
  FiX,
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
  const [selectedMedia, setSelectedMedia] = useState(null);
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

  // Close modal on Escape key
  useEffect(() => {
    const handleKeyDown = e => {
      if (e.key === 'Escape') setSelectedMedia(null);
    };
    if (selectedMedia) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [selectedMedia]);

  if (total === 0) return null;

  return (
    <section className="bg-slate-50/60 px-3.5 py-8 md:px-8 md:py-14 border-y border-dark/5">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="flex flex-col items-center text-center">
          <h2 className="mt-3 font-heading text-base font-bold text-dark sm:text-2xl">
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
                    <button
                      type="button"
                      tabIndex={isActive ? 0 : -1}
                      onClick={() => setSelectedMedia(item)}
                      className="group flex h-full w-full flex-col text-left md:flex-row cursor-pointer"
                    >
                      {/* Image */}
                      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-slate-900 md:w-3/5">
                        <img
                          src={isVideo ? item.thumbnail : item.image}
                          alt={item.title}
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />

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

                        <div className="absolute inset-0 flex items-center justify-center">
                          {isVideo ? (
                            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/95 text-dark shadow-lg ring-4 ring-white/40 transition-transform group-hover:scale-110">
                              <FiPlay className="ml-1 text-2xl" />
                            </span>
                          ) : (
                            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-dark opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                              <FiMaximize2 className="text-lg" />
                            </span>
                          )}
                        </div>

                        {isVideo && item.duration && (
                          <span className="absolute bottom-2.5 right-3 rounded bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white">
                            {item.duration}
                          </span>
                        )}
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
                            {isVideo ? 'ভিডিও দেখুন' : 'ছবি বিস্তারিত'} &rarr;
                          </span>
                        </div>
                      </div>
                    </button>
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

      {/* Lightbox / Video Modal */}
      {selectedMedia && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedMedia(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5 backdrop-blur-sm"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-in fade-in zoom-in-95 duration-200"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-primary/20 px-2.5 py-0.5 text-xs font-semibold text-dark">
                  {selectedMedia.categoryLabel}
                </span>
                <span className="text-xs text-slate-500">
                  {selectedMedia.year}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMedia(null)}
                aria-label="বন্ধ করুন"
                className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-dark"
              >
                <FiX className="text-xl" />
              </button>
            </div>

            <div className="relative overflow-y-auto">
              {selectedMedia.type === 'video' ? (
                <div className="relative aspect-video w-full bg-black">
                  <iframe
                    src={selectedMedia.videoUrl}
                    title={selectedMedia.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                </div>
              ) : (
                <div className="flex max-h-[60vh] w-full items-center justify-center overflow-hidden bg-slate-950">
                  <img
                    src={selectedMedia.image}
                    alt={selectedMedia.title}
                    className="max-h-[60vh] w-full object-contain"
                  />
                </div>
              )}

              <div className="p-4 sm:p-6">
                {selectedMedia.subtitle && (
                  <p className="flex items-center gap-1 text-xs font-medium text-slate-500">
                    <FiMapPin className="text-slate-400" />
                    <span>{selectedMedia.subtitle}</span>
                    <span className="mx-1">•</span>
                    <span>{selectedMedia.date}</span>
                  </p>
                )}
                <h3 className="mt-1 font-heading text-lg sm:text-xl font-bold text-dark">
                  {selectedMedia.title}
                </h3>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-dark-muted">
                  {selectedMedia.description}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default AchievementsSection;
