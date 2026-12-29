import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { createPortal } from 'react-dom';
import { FiDownload, FiX } from 'react-icons/fi';
import { getBookSlug } from '../../utils/bookSlug';

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

function PdfPages({ url }) {
  const [numPages, setNumPages] = useState(0);
  const [width, setWidth] = useState(0);
  const [node, setNode] = useState(null);
  const containerRef = useCallback(element => setNode(element), []);

  useEffect(() => {
    if (!node) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.floor(entry.contentRect.width);
      // ছোটখাটো পরিবর্তনে পাতা আবার আঁকা হবে না
      setWidth(prev => (Math.abs(prev - next) > 2 ? next : prev));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);

  const status = text => (
    <p className="py-20 text-center text-sm text-white/80">{text}</p>
  );

  return (
    <div ref={containerRef} className="w-full">
      <Document
        file={url}
        onLoadSuccess={pdf => setNumPages(pdf.numPages)}
        loading={status('লোড হচ্ছে…')}
        error={status('PDF দেখানো যাচ্ছে না। ডাউনলোড করে পড়ুন।')}
      >
        {width > 0 &&
          Array.from({ length: numPages }, (_, index) => (
            <Page
              key={index}
              pageNumber={index + 1}
              width={width}
              devicePixelRatio={Math.min(window.devicePixelRatio, 2)}
              loading={null}
              renderTextLayer={false}
              renderAnnotationLayer={false}
              className="mb-3 overflow-hidden rounded-lg shadow-lg"
            />
          ))}
      </Document>
    </div>
  );
}

function BookPdfModal({ book, onClose }) {
  const closeButtonRef = useRef(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    const previousActiveElement = document.activeElement;
    const previousStyles = {
      rootOverflow: root.style.overflow,
      rootScrollBehavior: root.style.scrollBehavior,
      overflow: body.style.overflow,
      paddingRight: body.style.paddingRight,
    };
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    root.style.overflow = 'hidden';
    root.style.scrollBehavior = 'auto';
    body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }
    closeButtonRef.current?.focus({ preventScroll: true });

    return () => {
      root.style.overflow = previousStyles.rootOverflow;
      root.style.scrollBehavior = previousStyles.rootScrollBehavior;
      body.style.overflow = previousStyles.overflow;
      body.style.paddingRight = previousStyles.paddingRight;
      if (
        previousActiveElement instanceof HTMLElement &&
        previousActiveElement.isConnected
      ) {
        previousActiveElement.focus({ preventScroll: true });
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = event => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!book) return null;

  const title = book.title?.bn || book.title || 'বই প্রিভিউ';
  const url = book.samplePdfUrl;
  const fileName = book.samplePdfName || `${getBookSlug(book)}.pdf`;

  return createPortal(
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center bg-black/70 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} PDF`}
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-dark shadow-2xl">
        <div className="flex shrink-0 items-center justify-end gap-2 p-3">
          {url && (
            <a
              href={url}
              download={fileName}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-dark transition hover:bg-primary-hover"
            >
              <FiDownload size={15} />
              <span>ডাউনলোড</span>
            </a>
          )}
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="rounded-lg bg-white/15 p-2 text-white transition hover:bg-white/25"
          >
            <FiX size={20} />
          </button>
        </div>

        {/* স্ক্রলবারের জায়গা সবসময় রাখা হয়েছে, তাই প্রস্থ বারবার বদলায় না */}
        <div className="min-h-0 flex-1 overflow-y-scroll px-3 pb-3 [scrollbar-gutter:stable] [overflow-anchor:none]">
          {url ? (
            <PdfPages key={url} url={url} />
          ) : (
            <p className="py-20 text-center text-sm text-white/80">
              নমুনা PDF এখনো যুক্ত করা হয়নি।
            </p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default BookPdfModal;
