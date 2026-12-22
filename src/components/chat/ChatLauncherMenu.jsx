import { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FaWhatsapp } from 'react-icons/fa';
import {
  FiChevronRight,
  FiExternalLink,
  FiPhoneCall,
  FiX,
} from 'react-icons/fi';
import { IoChatbubbleEllipses } from 'react-icons/io5';
import ImoIcon from '../common/ImoIcon';
import {
  IMO_URL,
  useSiteInfo,
  whatsappLink,
} from '../../hooks/usePublicSettings';

const EXTERNAL_CHANNELS = [
  {
    key: 'whatsapp',
    label: 'WhatsApp',
    subtitle: 'হোয়াটসঅ্যাপে সরাসরি মেসেজ করুন',
    href: '',
    iconBg: 'bg-[#25D366] text-white shadow-sm shadow-[#25D366]/30',
    hoverBorder: 'hover:border-[#25D366]/40 hover:bg-[#25D366]/[0.06]',
    Icon: FaWhatsapp,
    iconSize: 20,
  },
  {
    key: 'imo',
    label: 'imo',
    subtitle: 'ইমোতে চ্যাট ও কল করুন',
    href: IMO_URL,
    iconBg: 'bg-[#0099FF] text-white shadow-sm shadow-[#0099FF]/30',
    hoverBorder: 'hover:border-[#0099FF]/40 hover:bg-[#0099FF]/[0.06]',
    Icon: ImoIcon,
  },
  {
    key: 'call',
    label: 'ফোন করুন',
    subtitle: '',
    href: '',
    iconBg: 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30',
    hoverBorder: 'hover:border-emerald-600/40 hover:bg-emerald-600/[0.06]',
    Icon: FiPhoneCall,
    iconSize: 18,
  },
];

/**
 * Floating message launcher button with a contact-channel chooser popup.
 */
export default function ChatLauncherMenu({
  isMenuOpen,
  onToggleMenu,
  onCloseMenu,
  onOpenLiveChat,
  badgeCount = 0,
  isStaff = false,
  staffOnline = null,
}) {
  const containerRef = useRef(null);
  const reduceMotion = useReducedMotion();
  const site = useSiteInfo();
  const externalChannels = EXTERNAL_CHANNELS.map(channel => {
    if (channel.key === 'whatsapp') {
      return {
        ...channel,
        href: whatsappLink(site.whatsapp),
        subtitle: 'হোয়াটসঅ্যাপে সরাসরি মেসেজ করুন',
      };
    }
    if (channel.key === 'call') {
      return {
        ...channel,
        href: `tel:${site.phone.replace(/[^\d+]/g, '')}`,
        subtitle: site.phone,
      };
    }
    return channel;
  }).filter(channel => channel.href);

  useEffect(() => {
    if (!isMenuOpen) return undefined;

    const handlePointerDown = event => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        onCloseMenu();
      }
    };

    const handleKeyDown = event => {
      if (event.key === 'Escape') onCloseMenu();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen, onCloseMenu]);

  return (
    <div
      ref={containerRef}
      className="fixed bottom-4 right-4 z-[95] flex flex-col items-end gap-2 sm:bottom-5 sm:right-5 sm:gap-3"
    >
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            role="dialog"
            aria-label="যোগাযোগের মাধ্যম"
            initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: reduceMotion ? 0 : 0.18, ease: 'easeOut' }}
            className="w-[216px] overflow-hidden rounded-xl border border-dark/10 bg-white shadow-[0_18px_40px_rgba(10,10,10,0.2)] sm:w-[316px] sm:rounded-2xl"
          >
            <div className="flex items-center justify-between bg-dark px-2.5 py-1.5 text-white sm:px-4 sm:py-3">
              <div className="flex items-center gap-2 sm:gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-dark [&>svg]:scale-[0.75] sm:h-8 sm:w-8 sm:[&>svg]:scale-100">
                  <IoChatbubbleEllipses size={17} />
                </span>
                <div>
                  <h3 className="font-heading text-xs font-bold leading-tight text-white sm:text-sm">
                    যোগাযোগ করুন
                  </h3>
                  <p className="hidden text-[11px] text-white/70 sm:block">
                    পছন্দের মাধ্যম বেছে নিন
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseMenu}
                aria-label="মেনু বন্ধ করুন"
                className="rounded-lg p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                <FiX size={16} />
              </button>
            </div>

            <div className="space-y-1 bg-white p-1.5 sm:space-y-2 sm:p-2.5">
              {externalChannels.map(
                ({
                  key,
                  label,
                  subtitle,
                  href,
                  iconBg,
                  hoverBorder,
                  Icon,
                  iconSize,
                }) => (
                  <a
                    key={key}
                    href={href}
                    target={key === 'call' ? undefined : '_blank'}
                    rel={key === 'call' ? undefined : 'noopener noreferrer'}
                    onClick={onCloseMenu}
                    className={`group flex items-center gap-2 rounded-lg border border-slate-200/80 bg-white px-2 py-1 transition duration-150 sm:gap-3 sm:rounded-xl sm:px-3 sm:py-2.5 ${hoverBorder}`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-105 [&>*]:scale-[0.7] sm:h-10 sm:w-10 sm:[&>*]:scale-100 ${iconBg}`}
                    >
                      <Icon size={iconSize} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-heading text-xs font-bold leading-tight text-ink sm:text-sm">
                        {label}
                      </p>
                      <p className="hidden truncate text-[11px] text-ink-muted sm:block">
                        {subtitle}
                      </p>
                    </div>
                    <FiExternalLink
                      size={15}
                      className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-ink"
                    />
                  </a>
                ),
              )}

              <button
                type="button"
                onClick={() => {
                  onCloseMenu();
                  onOpenLiveChat();
                }}
                className="group flex w-full items-center gap-2 rounded-lg border border-slate-200/80 bg-white px-2 py-1 text-left transition duration-150 hover:border-primary/60 hover:bg-primary/[0.08] sm:gap-3 sm:rounded-xl sm:px-3 sm:py-2.5"
              >
                <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-dark text-primary shadow-sm transition-transform duration-150 group-hover:scale-105 [&>svg]:scale-[0.7] sm:h-10 sm:w-10 sm:[&>svg]:scale-100">
                  <IoChatbubbleEllipses size={19} />
                  {staffOnline === true && !isStaff && (
                    <span
                      className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
                      aria-hidden="true"
                    />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-heading text-xs font-bold leading-tight text-ink sm:text-sm">
                    লাইভ চ্যাট
                  </p>
                  <p className="hidden truncate text-[11px] text-ink-muted sm:block">
                    {isStaff
                      ? 'ম্যানেজমেন্ট ইনবক্স খুলুন'
                      : 'ওয়েবসাইটে সরাসরি মেসেজ করুন'}
                  </p>
                </div>
                {badgeCount > 0 ? (
                  <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white">
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                ) : (
                  <FiChevronRight
                    size={17}
                    className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-ink"
                  />
                )}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={onToggleMenu}
        aria-expanded={isMenuOpen}
        aria-label={isMenuOpen ? 'চ্যাট মেনু বন্ধ করুন' : 'মেসেজ অপশন খুলুন'}
        title={isMenuOpen ? 'বন্ধ করুন' : 'মেসেজ করুন'}
        className={`relative flex h-11 w-11 items-center justify-center rounded-full transition duration-200 [&>svg]:scale-[0.8] sm:h-14 sm:w-14 sm:[&>svg]:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
          isMenuOpen
            ? 'bg-dark text-white ring-2 ring-primary shadow-[0_10px_28px_rgba(10,10,10,0.28)] hover:bg-dark-gray'
            : 'bg-gradient-to-br from-[#FDB82E] to-[#E5A316] text-dark ring-2 ring-white shadow-[0_10px_28px_rgba(10,10,10,0.25)] hover:-translate-y-0.5 hover:scale-105 active:scale-95'
        }`}
      >
        {isMenuOpen ? <FiX size={24} /> : <IoChatbubbleEllipses size={26} />}
        {!isMenuOpen && badgeCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {badgeCount > 99 ? '99+' : badgeCount}
          </span>
        )}
      </button>
    </div>
  );
}
