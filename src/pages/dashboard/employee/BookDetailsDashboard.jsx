// import { useCallback, useEffect, useState } from 'react';
// import { formatIsbn } from '../../../utils/isbn';
// import {
//   FiAlertCircle,
//   FiArrowLeft,
//   FiBook,
//   FiCalendar,
//   FiClock,
//   FiDollarSign,
//   FiDownload,
//   FiEdit2,
//   FiExternalLink,
//   FiFileText,
//   FiLayers,
//   FiPackage,
//   FiPercent,
//   FiRefreshCw,
//   FiShare2,
//   FiSliders,
//   FiTag,
//   FiTrash2,
//   FiUser,
//   FiX,
// } from 'react-icons/fi';
// import { Link, useNavigate, useParams } from 'react-router-dom';
// import toast from 'react-hot-toast';
import UnitCostFields, { useUnitCost } from '../../../components/dashboard/UnitCostFields';
// import DatePicker from 'react-datepicker';
// import 'react-datepicker/dist/react-datepicker.css';
// import ConfirmModal from '../../../components/dashboard/ConfirmModal';
// import StatusBadge from '../../../components/dashboard/StatusBadge';
// import RichTextContent from '../../../components/common/RichTextContent';
// import Skeleton from '../../../components/common/Skeleton';
// import { booksApi } from '../../../features/dashboard/books/booksApi';
// import { getBookPath } from '../../../utils/bookSlug';

// const FALLBACK_COVER =
//   'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=700&q=80';

// const formatTaka = value =>
//   `৳${Number(value || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 })}`;

// const formatDate = val => {
//   if (!val) return '—';
//   const d = new Date(val);
//   if (Number.isNaN(d.getTime())) return String(val);
//   return d.toLocaleDateString('en-GB', {
//     day: '2-digit',
//     month: 'short',
//     year: 'numeric',
//   });
// };

// const formatDateTime = val => {
//   if (!val) return '—';
//   const d = new Date(val);
//   if (Number.isNaN(d.getTime())) return String(val);
//   return d.toLocaleString('en-GB', {
//     day: '2-digit',
//     month: 'short',
//     year: 'numeric',
//     hour: '2-digit',
//     minute: '2-digit',
//   });
// };

// function StatusUpdateModal({ book, onClose, onUpdated }) {
//   const [status, setStatus] = useState(
//     String(book?.status || 'DRAFT').toUpperCase(),
//   );
//   const [scheduledAt, setScheduledAt] = useState(() => {
//     if (book?.scheduledAt) {
//       const parsed = new Date(book.scheduledAt);
//       if (!Number.isNaN(parsed.getTime())) return parsed;
//     }
//     const d = new Date(Date.now() + 86400000);
//     d.setHours(10, 0, 0, 0);
//     return d;
//   });
//   const [saving, setSaving] = useState(false);

//   const handleSubmit = async e => {
//     e.preventDefault();
//     setSaving(true);
//     try {
//       const res = await booksApi.updateBookStatus(book.id, {
//         status,
//         ...(status === 'SCHEDULED'
//           ? { scheduledAt: scheduledAt.toISOString() }
//           : {}),
//       });
//       toast.success(`Book status updated to ${status}.`);
//       onUpdated(res?.data || null);
//       onClose();
//     } catch (err) {
//       toast.error(err?.message || 'Failed to update status.');
//     } finally {
//       setSaving(false);
//     }
//   };

//   return (
//     <div
//       className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
//       onMouseDown={e => e.target === e.currentTarget && onClose()}
//     >
//       <form
//         onSubmit={handleSubmit}
//         role="dialog"
//         aria-modal="true"
//         className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
//       >
//         <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
//           <div>
//             <h3 className="font-heading text-base font-bold text-slate-900">
//               Update Publication Status
//             </h3>
//             <p className="mt-0.5 truncate text-xs text-slate-500">
//               {book?.title}
//             </p>
//           </div>
//           <button
//             type="button"
//             onClick={onClose}
//             className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
//             aria-label="Close"
//           >
//             <FiX size={16} />
//           </button>
//         </div>

//         <div className="space-y-4">
//           <div>
//             <label className="mb-1.5 block text-xs font-semibold text-slate-700">
//               Publication Status
//             </label>
//             <select
//               value={status}
//               onChange={e => setStatus(e.target.value)}
//               className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-primary"
//             >
//               <option value="DRAFT">DRAFT</option>
//               <option value="PENDING">PENDING</option>
//               <option value="PUBLISHED">PUBLISHED</option>
//               <option value="SCHEDULED">SCHEDULED</option>
//               <option value="ARCHIVED">ARCHIVED</option>
//             </select>
//           </div>

//           {status === 'SCHEDULED' && (
//             <div>
//               <label className="mb-1.5 block text-xs font-semibold text-slate-700">
//                 Scheduled Publish Date &amp; Time
//               </label>
//               <DatePicker
//                 selected={scheduledAt}
//                 onChange={date => date && setScheduledAt(date)}
//                 showTimeSelect
//                 timeFormat="HH:mm"
//                 timeIntervals={15}
//                 dateFormat="dd MMM yyyy, h:mm aa"
//                 minDate={new Date()}
//                 className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary"
//                 wrapperClassName="w-full"
//               />
//             </div>
//           )}
//         </div>

//         <div className="mt-5 flex justify-end gap-2">
//           <button
//             type="button"
//             onClick={onClose}
//             className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
//           >
//             Cancel
//           </button>
//           <button
//             type="submit"
//             disabled={saving}
//             className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark hover:bg-primary-hover disabled:opacity-50"
//           >
//             {saving ? 'Updating...' : 'Save Status'}
//           </button>
//         </div>
//       </form>
//     </div>
//   );
// }

// export default function BookDetailsDashboard() {
//   const { id } = useParams();
//   const navigate = useNavigate();

//   const [book, setBook] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState('');
//   const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
//   const [isDeleting, setIsDeleting] = useState(false);
//   const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);

//   const loadBook = useCallback(async () => {
//     if (!id) return;
//     setLoading(true);
//     setError('');
//     try {
//       const res = await booksApi.getBookById(id);
//       setBook(res?.data || null);
//     } catch (err) {
//       setError(err?.message || 'Failed to load book details.');
//       setBook(null);
//     } finally {
//       setLoading(false);
//     }
//   }, [id]);

//   useEffect(() => {
//     loadBook();
//   }, [loadBook]);

//   const handleDelete = async () => {
//     if (!book) return;
//     setIsDeleting(true);
//     try {
//       await booksApi.deleteBook(book.id);
//       toast.success('Book deleted successfully');
//       navigate('/dashboard/books');
//     } catch (err) {
//       toast.error(err?.message || 'Failed to delete book');
//       setIsDeleting(false);
//       setIsDeleteModalOpen(false);
//     }
//   };

//   const handleCopyLink = () => {
//     if (!book) return;
//     const url = `${window.location.origin}${getBookPath(book)}`;
//     navigator.clipboard.writeText(url);
//     toast.success('Public book link copied to clipboard');
//   };

//   if (loading) {
//     return (
//       <div aria-hidden="true" className="mx-auto max-w-6xl space-y-6">
//         <div className="flex items-center justify-between gap-4">
//           <Skeleton className="h-9 w-36 bg-slate-200/80" />
//           <div className="flex gap-2">
//             <Skeleton className="h-9 w-24 bg-slate-200/80" />
//             <Skeleton className="h-9 w-24 bg-slate-200/80" />
//           </div>
//         </div>
//         <div className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-6 lg:grid-cols-[260px_1fr]">
//           <Skeleton className="aspect-[3/4] w-full rounded-xl bg-slate-200/80" />
//           <div className="space-y-4">
//             <Skeleton className="h-7 w-2/3 bg-slate-200/80" />
//             <Skeleton className="h-4 w-1/3 bg-slate-200/80" />
//             <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
//               <Skeleton className="h-16 w-full rounded-xl bg-slate-200/80" />
//               <Skeleton className="h-16 w-full rounded-xl bg-slate-200/80" />
//               <Skeleton className="h-16 w-full rounded-xl bg-slate-200/80" />
//               <Skeleton className="h-16 w-full rounded-xl bg-slate-200/80" />
//             </div>
//             <Skeleton className="h-24 w-full bg-slate-200/80" />
//           </div>
//         </div>
//       </div>
//     );
//   }

//   if (error) {
//     return (
//       <div className="mx-auto max-w-4xl px-4 py-12 text-center">
//         <div className="rounded-2xl border border-rose-200 bg-rose-50 p-10 shadow-xs">
//           <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white text-3xl text-rose-500">
//             <FiAlertCircle />
//           </div>
//           <h2 className="font-heading text-2xl font-bold text-slate-900">
//             Unable to Load Book
//           </h2>
//           <p className="mt-2 text-sm text-rose-700">{error}</p>
//           <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
//             <button
//               type="button"
//               onClick={loadBook}
//               className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-dark hover:bg-primary-hover"
//             >
//               <FiRefreshCw /> Retry
//             </button>
//             <Link
//               to="/dashboard/books"
//               className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
//             >
//               <FiArrowLeft /> Back to Book Catalog
//             </Link>
//           </div>
//         </div>
//       </div>
//     );
//   }

//   if (!book) {
//     return (
//       <div className="mx-auto max-w-4xl px-4 py-12 text-center">
//         <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-xs">
//           <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-3xl text-amber-500">
//             <FiBook />
//           </div>
//           <h2 className="font-heading text-2xl font-bold text-dark">
//             Book Not Found
//           </h2>
//           <p className="mt-2 text-slate-500">
//             The book you are looking for does not exist or might have been removed.
//           </p>
//           <div className="mt-6">
//             <Link
//               to="/dashboard/books"
//               className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-dark hover:bg-primary-hover"
//             >
//               <FiArrowLeft /> Back to Book Catalog
//             </Link>
//           </div>
//         </div>
//       </div>
//     );
//   }

//   const retailPrice = Number(book.price ?? book.retailPrice ?? 0);
//   const discountPercent = Number(book.discountPercent ?? book.discount ?? 0);
//   const salePrice =
//     book.salePrice != null
//       ? Number(book.salePrice)
//       : discountPercent > 0
//         ? Math.round(retailPrice * (1 - discountPercent / 100))
//         : retailPrice;
//   const wholesalePrice =
//     book.wholesalePrice != null ? Number(book.wholesalePrice) : null;
//   const profitMargin =
//     wholesalePrice !== null ? salePrice - wholesalePrice : null;
//   const marginPercent =
//     wholesalePrice && wholesalePrice > 0 && profitMargin !== null
//       ? ((profitMargin / wholesalePrice) * 100).toFixed(1)
//       : null;
//   const stockCount = Number(book.stock || 0);
//   const alertLimit = Number(book.alertLimit ?? book.lowStockLimit ?? 5);
//   const coverUrl = book.coverImageUrl || book.cover || FALLBACK_COVER;
//   const galleryImages = Array.isArray(book.imageUrls) ? book.imageUrls : [];
//   const categoryLabel =
//     book.categoryObj?.nameBn &&
//     book.categoryObj?.nameEn &&
//     book.categoryObj.nameEn !== book.categoryObj.nameBn
//       ? `${book.categoryObj.nameBn} (${book.categoryObj.nameEn})`
//       : book.category || 'General';
//   const publisherLabel =
//     book.publisherObj?.nameBn ||
//     book.publisherObj?.nameEn ||
//     book.publisher ||
//     '—';

//   return (
//     <div className="mx-auto max-w-7xl pb-16">
//       {/* Top Navigation & Actions Bar */}
//       <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
//         <div className="flex items-center gap-3">
//           <Link
//             to="/dashboard/books"
//             className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
//             title="Back to Catalog"
//           >
//             <FiArrowLeft className="text-lg" />
//           </Link>
//           <div>
//             <div className="flex flex-wrap items-center gap-2">
//               <h1 className="font-heading text-xl  tracking-tight text-slate-900 sm:text-lg">
//                 {book.title}
//               </h1>
//               <StatusBadge status={book.status || 'DRAFT'} />
//               {book.availability && (
//                 <StatusBadge status={book.availability} />
//               )}
//               {book.isScheduled && (
//                 <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
//                   <FiClock className="text-xs" /> Scheduled
//                 </span>
//               )}
//             </div>
//             {/* <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
//               SKU:{' '}
//               <span className="font-mono font-medium text-slate-700">
//                 {book.sku || `HP-${String(book.id).slice(0, 8)}`}
//               </span>{' '}
//               • Slug:{' '}
//               <span className="font-mono text-slate-600">
//                 {book.slug || '—'}
//               </span>
//             </p> */}
//           </div>
//         </div>

//         {/* Action Buttons */}
//         <div className="flex flex-wrap items-center gap-2.5">
//           <button
//             type="button"
//             onClick={handleCopyLink}
//             className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 focus-visible:outline-none"
//             title="Copy Public Store Link"
//           >
//             <FiShare2 className="text-slate-500" />
//             {/* <span className="hidden sm:inline">Share Link</span> */}
//           </button>

//           <Link
//             to={getBookPath(book)}
//             target="_blank"
//             rel="noopener noreferrer"
//             className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 focus-visible:outline-none"
//           >
//             <FiExternalLink className="text-slate-500" />
//             {/* <span>Store View</span> */}
//           </Link>

//           <button
//             type="button"
//             onClick={() => setIsStatusModalOpen(true)}
//             className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 focus-visible:outline-none"
//           >
//             <FiSliders className="text-slate-500" />
//             {/* <span>Status</span> */}
//           </button>

//           <Link
//             to={`/dashboard/books/edit/${book.id}`}
//             className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-dark shadow-xs transition hover:bg-primary-hover focus-visible:outline-none"
//           >
//             <FiEdit2 />
//             {/* <span>Edit Book</span> */}
//           </Link>

//           <button
//             type="button"
//             onClick={() => setIsDeleteModalOpen(true)}
//             className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 focus-visible:outline-none"
//           >
//             <FiTrash2 />
//             {/* <span className="hidden sm:inline">Delete</span> */}
//           </button>
//         </div>
//       </div>

//       {/* Main Grid Content */}
//       <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
//         {/* Left Column: Media & Highlights */}
//         <div className="space-y-6 lg:col-span-4">
//           {/* Book Cover Card */}
//           <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
//             <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
//               Book Cover &amp; Media
//             </h3>
//             <div className="relative mx-auto flex aspect-[3/4] max-w-[280px] items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50 shadow-inner">
//               <img
//                 src={coverUrl}
//                 alt={book.title}
//                 onError={e => {
//                   e.currentTarget.src = FALLBACK_COVER;
//                 }}
//                 className="h-full w-full object-cover transition duration-300 hover:scale-105"
//               />
//             </div>

//             {galleryImages.length > 0 && (
//               <div className="mt-4">
//                 <p className="mb-2 text-xs font-semibold text-slate-500">
//                   Gallery Images ({galleryImages.length})
//                 </p>
//                 <div className="grid grid-cols-4 gap-2">
//                   {galleryImages.map((imgUrl, idx) => (
//                     <a
//                       key={`${imgUrl}-${idx}`}
//                       href={imgUrl}
//                       target="_blank"
//                       rel="noopener noreferrer"
//                       className="aspect-square overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
//                     >
//                       <img
//                         src={imgUrl}
//                         alt={`Gallery ${idx + 1}`}
//                         className="h-full w-full object-cover"
//                       />
//                     </a>
//                   ))}
//                 </div>
//               </div>
//             )}

//             {/* Quick Metrics */}
//             <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-center">
//               <div className="rounded-xl bg-slate-50/80 p-2.5">
//                 <p className="text-xs font-medium text-slate-500">
//                   Stock Count
//                 </p>
//                 <p
//                   className={`mt-1 text-lg font-bold ${
//                     stockCount === 0
//                       ? 'text-rose-600'
//                       : stockCount <= alertLimit
//                         ? 'text-amber-600'
//                         : 'text-slate-900'
//                   }`}
//                 >
//                   {stockCount} copies
//                 </p>
//               </div>
//               <div className="rounded-xl bg-slate-50/80 p-2.5">
//                 <p className="text-xs font-medium text-slate-500">
//                   Royalty Rate
//                 </p>
//                 <p className="mt-1 text-lg font-bold text-slate-900">
//                   {book.royaltyRate !== null && book.royaltyRate !== undefined
//                     ? `${book.royaltyRate}%`
//                     : '—'}
//                 </p>
//               </div>
//             </div>
//           </div>

//           {/* Sample PDF Preview Card */}
//           <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
//             <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
//               Sample PDF Preview
//             </h3>
//             {book.samplePdfUrl ? (
//               <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
//                 <div className="flex items-start gap-3">
//                   <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
//                     <FiFileText className="text-xl" />
//                   </div>
//                   <div className="min-w-0 flex-1">
//                     <p className="truncate font-semibold text-slate-800">
//                       Sample Chapter Preview
//                     </p>
//                     <p className="truncate text-xs text-indigo-600">
//                       {book.samplePdfUrl}
//                     </p>
//                   </div>
//                 </div>
//                 <div className="mt-3.5 flex gap-2">
//                   <a
//                     href={book.samplePdfUrl}
//                     target="_blank"
//                     rel="noopener noreferrer"
//                     className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700"
//                   >
//                     <FiExternalLink /> Open PDF
//                   </a>
//                   <a
//                     href={book.samplePdfUrl}
//                     download
//                     className="inline-flex items-center justify-center rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
//                     title="Download PDF"
//                   >
//                     <FiDownload />
//                   </a>
//                 </div>
//               </div>
//             ) : (
//               <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-6 text-center">
//                 <FiFileText className="text-2xl text-slate-300" />
//                 <p className="mt-2 text-xs font-medium text-slate-400">
//                   No sample PDF attached for this book
//                 </p>
//                 <Link
//                   to={`/dashboard/books/edit/${book.id}`}
//                   className="mt-2 text-xs font-semibold text-primary-hover hover:underline"
//                 >
//                   Attach sample PDF →
//                 </Link>
//               </div>
//             )}
//           </div>

//           {/* Schedule Info (if scheduled) */}
//           {book.scheduledAt && (
//             <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-xs">
//               <div className="flex items-center gap-2 font-semibold text-indigo-900">
//                 <FiCalendar className="text-indigo-600" />
//                 <span>Scheduled Publication</span>
//               </div>
//               <p className="mt-2 text-xs leading-relaxed text-indigo-700">
//                 This book is scheduled to be published on:
//               </p>
//               <div className="mt-2 rounded-lg border border-indigo-100 bg-white p-3 font-mono text-sm font-bold text-indigo-950">
//                 {formatDateTime(book.scheduledAt)}
//               </div>
//             </div>
//           )}
//         </div>

//         {/* Right Column: Comprehensive Book Specifications */}
//         <div className="space-y-6 lg:col-span-8">
//           {/* Section 1: Book Information */}
//           <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
//             <div className="mb-4 flex items-center justify-between  pb-3">
//               {/* <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-slate-900">
//                 <FiBook className="text-primary" />
//                 <span>Book Specifications</span>
//               </h2> */}
//               {/* <span className="text-xs font-medium text-slate-400">
//                 General Information
//               </span> */}
//             </div>

//             <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
//               <div>
//                 <dt className="text-xs font-medium text-slate-500">
//                   Book Title
//                 </dt>
//                 <dd className="mt-1 font-semibold text-slate-900">
//                   {book.title || '—'}
//                 </dd>
//               </div>

//               <div>
//                 <dt className="text-xs font-medium text-slate-500">Author</dt>
//                 <dd className="mt-1 flex items-center gap-1.5 font-semibold text-slate-900">
//                   <FiUser className="text-slate-400" />
//                   <span>{book.authorName || book.author || '—'}</span>
//                   {book.authorObj?.isVerified && (
//                     <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
//                       Verified
//                     </span>
//                   )}
//                 </dd>
//               </div>

//               <div>
//                 <dt className="text-xs font-medium text-slate-500">
//                   Publisher
//                 </dt>
//                 <dd className="mt-1 font-semibold text-slate-800">
//                   {publisherLabel}
//                 </dd>
//               </div>

//               <div>
//                 <dt className="text-xs font-medium text-slate-500">
//                   Category / Genre
//                 </dt>
//                 <dd className="mt-1">
//                   <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
//                     <FiTag className="text-xs" />
//                     {categoryLabel}
//                   </span>
//                 </dd>
//               </div>

//               <div>
//                 <dt className="text-xs font-medium text-slate-500">
//                   Total Pages
//                 </dt>
//                 <dd className="mt-1 font-medium text-slate-800">
//                   {book.totalPages ? `${book.totalPages} pages` : '—'}
//                 </dd>
//               </div>

//               <div>
//                 <dt className="text-xs font-medium text-slate-500">
//                   Cover / Binding
//                 </dt>
//                 <dd className="mt-1 font-medium text-slate-800">
//                   <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
//                     <FiLayers className="text-xs" />
//                     {book.coverType || 'PAPERBACK'}
//                   </span>
//                 </dd>
//               </div>

//               <div>
//                 <dt className="text-xs font-medium text-slate-500">
//                   Publishing Year
//                 </dt>
//                 <dd className="mt-1 font-medium text-slate-800">
//                   {book.publishYear || '—'}
//                 </dd>
//               </div>

//               <div>
//                 <dt className="text-xs font-medium text-slate-500">ISBN</dt>
//                 <dd className="mt-1 font-mono text-sm font-semibold text-slate-800">
//                   {book.isbn ? (
//                     formatIsbn(book.isbn)
//                   ) : (
//                     <span className="font-sans text-amber-700">
//                       Missing: edit the book to add it
//                     </span>
//                   )}
//                 </dd>
//               </div>

//               {/* <div>
//                 <dt className="text-xs font-medium text-slate-500">SKU</dt>
//                 <dd className="mt-1 font-mono text-sm font-semibold text-slate-800">
//                   {book.sku || `HP-${String(book.id).slice(0, 8)}`}
//                 </dd>
//               </div> */}

//               {book.translatorName && (
//                 <div>
//                   <dt className="text-xs font-medium text-slate-500">Translator</dt>
//                   <dd className="mt-1 font-medium text-slate-800">{book.translatorName}</dd>
//                 </div>
//               )}
//             </div>
//           </div>

//           {/* Section 2: Pricing & Inventory */}
//           <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
//             <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
//               <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-slate-900">
//                 <FiDollarSign className="text-emerald-600" />
//                 <span>Pricing &amp; Inventory</span>
//               </h2>
//               <span className="text-xs font-medium text-slate-400">
//                 Financial Details
//               </span>
//             </div>

//             <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
//               <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
//                 <p className="text-xs font-medium text-slate-500">
//                   Regular / Retail
//                 </p>
//                 <p className="mt-1 text-lg font-bold text-slate-800">
//                   {formatTaka(retailPrice)}
//                 </p>
//               </div>

//               <div className="rounded-xl border border-slate-100 bg-amber-50/40 p-3.5">
//                 <p className="text-xs font-medium text-amber-700">Discount</p>
//                 <p className="mt-1 flex items-center gap-1 text-lg font-bold text-amber-800">
//                   <span>{discountPercent}%</span>
//                   <FiPercent className="text-sm" />
//                 </p>
//               </div>

//               <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3.5">
//                 <p className="text-xs font-medium text-emerald-700">
//                   Selling Price
//                 </p>
//                 <p className="mt-1 text-lg font-bold text-emerald-900">
//                   {formatTaka(salePrice)}
//                 </p>
//               </div>

//               <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
//                 <p className="text-xs font-medium text-slate-500">
//                   Wholesale Price
//                 </p>
//                 <p className="mt-1 text-lg font-bold text-slate-800">
//                   {wholesalePrice !== null ? formatTaka(wholesalePrice) : '—'}
//                 </p>
//               </div>
//             </div>

//             {wholesalePrice !== null && wholesalePrice > 0 && profitMargin !== null && (
//               <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-100/70 px-4 py-3 text-xs sm:text-sm">
//                 <span className="font-medium text-slate-700">
//                   Estimated Margin Per Copy:
//                 </span>
//                 <span
//                   className={`font-bold ${
//                     profitMargin >= 0 ? 'text-emerald-700' : 'text-rose-600'
//                   }`}
//                 >
//                   {profitMargin >= 0 ? '+' : ''}
//                   {formatTaka(profitMargin)} ({marginPercent}%)
//                 </span>
//               </div>
//             )}

//             {/* Stock Breakdown */}
//             <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
//               <div className="flex items-center gap-3">
//                 <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
//                   <FiPackage className="text-lg" />
//                 </div>
//                 <div>
//                   <p className="text-xs font-medium text-slate-500">
//                     Stock Availability
//                   </p>
//                   <div className="mt-0.5">
//                     {book.availability ? (
//                       <StatusBadge status={book.availability} />
//                     ) : (
//                       <span className="font-semibold text-slate-900">
//                         {stockCount > 0 ? 'In Stock' : 'Out of Stock'}
//                       </span>
//                     )}
//                   </div>
//                 </div>
//               </div>

//               <div className="flex items-center gap-3">
//                 <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
//                   <FiAlertCircle className="text-lg" />
//                 </div>
//                 <div>
//                   <p className="text-xs font-medium text-slate-500">
//                     Low Stock Limit Alert
//                   </p>
//                   <p className="font-semibold text-slate-900">
//                     {alertLimit} copies
//                   </p>
//                 </div>
//               </div>
//             </div>
//           </div>

//           {/* Section 3: Product Description */}
//           <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
//             <h2 className="mb-3 font-heading text-lg font-bold text-slate-900">
//               Product Description
//             </h2>
//             <RichTextContent
//               content={book.description}
//               className="max-w-none text-sm leading-relaxed text-slate-700"
//               emptyFallback={
//                 <p className="text-sm italic text-slate-400">
//                   No description provided for this book.
//                 </p>
//               }
//             />
//           </div>

//           {/* Section 4: Audit & Metadata */}
//           <div className="rounded-2xl border border-slate-200/80 bg-white p-5 text-xs text-slate-500 shadow-xs">
//             <div className="flex flex-wrap items-center justify-between gap-3">
//               <div>
//                 <span>Published At: </span>
//                 <span className="font-medium text-slate-700">
//                   {formatDate(book.publishedAt)}
//                 </span>
//               </div>
//               <div>
//                 <span>Created At: </span>
//                 <span className="font-medium text-slate-700">
//                   {formatDate(book.createdAt)}
//                 </span>
//               </div>
//               <div>
//                 <span>Last Updated: </span>
//                 <span className="font-medium text-slate-700">
//                   {formatDate(book.updatedAt || book.createdAt)}
//                 </span>
//               </div>
//               <div>
//                 <span>Record ID: </span>
//                 <span className="font-mono font-medium text-slate-700">
//                   {book.id}
//                 </span>
//               </div>
//             </div>
//           </div>
//         </div>
//       </div>

//       {/* Delete Confirmation Modal */}
//       <ConfirmModal
//         isOpen={isDeleteModalOpen}
//         title="Delete Book?"
//         message={`Are you sure you want to permanently delete "${book.title}" from the catalog? This action cannot be undone.`}
//         confirmLabel={isDeleting ? 'Deleting...' : 'Delete Book'}
//         onConfirm={handleDelete}
//         onCancel={() => setIsDeleteModalOpen(false)}
//       />

//       {/* Status Update Modal */}
//       {isStatusModalOpen && (
//         <StatusUpdateModal
//           book={book}
//           onClose={() => setIsStatusModalOpen(false)}
//           onUpdated={updatedBook => {
//             if (updatedBook) {
//               setBook(prev => ({ ...prev, ...updatedBook }));
//             } else {
//               loadBook();
//             }
//           }}
//         />
//       )}
//     </div>
//   );
// }

import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatIsbn } from '../../../utils/isbn';
import {
  FiAlertCircle,
  FiArrowLeft,
  FiBook,
  FiCalendar,
  FiClock,
  FiDownload,
  FiDollarSign,
  FiEdit2,
  FiExternalLink,
  FiFileText,
  FiPackage,
  FiPlus,
  FiRefreshCw,
  FiShare2,
  FiSliders,
  FiTrash2,
  FiX,
} from 'react-icons/fi';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import ConfirmModal from '../../../components/dashboard/ConfirmModal';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import RichTextContent from '../../../components/common/RichTextContent';
import Skeleton from '../../../components/common/Skeleton';
import {
  createBookCost,
  getBookProductionCosts,
} from '../../../features/dashboard/admin/costsApi';
import { useAuth } from '../../../features/auth/useAuth';
import { booksApi } from '../../../features/dashboard/books/booksApi';
import { getBookPath } from '../../../utils/bookSlug';
import { COST_TYPES } from '../../../utils/costStorage';

const FALLBACK_COVER =
  'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=700&q=80';

const DEFAULT_BOOK_COST_DATE = (() => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
})();

const formatTaka = value =>
  `৳${Number(value || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 })}`;

const formatDate = val => {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatDateTime = val => {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

function StatusUpdateModal({ book, onClose, onUpdated }) {
  const [status, setStatus] = useState(
    String(book?.status || 'DRAFT').toUpperCase(),
  );
  const [scheduledAt, setScheduledAt] = useState(() => {
    if (book?.scheduledAt) {
      const parsed = new Date(book.scheduledAt);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    const d = new Date(Date.now() + 86400000);
    d.setHours(10, 0, 0, 0);
    return d;
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async e => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await booksApi.updateBookStatus(book.id, {
        status,
        ...(status === 'SCHEDULED'
          ? { scheduledAt: scheduledAt.toISOString() }
          : {}),
      });
      toast.success(`Book status updated to ${status}.`);
      onUpdated(res?.data || null);
      onClose();
    } catch (err) {
      toast.error(err?.message || 'Failed to update status.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-heading text-base font-bold text-slate-900">
              Update Publication Status
            </h3>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {book?.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <FiX size={16} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Publication Status
            </label>
            <select
              value={status}
              onChange={e => setStatus(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-primary"
            >
              <option value="DRAFT">DRAFT</option>
              <option value="PENDING">PENDING</option>
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="SCHEDULED">SCHEDULED</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
          </div>

          {status === 'SCHEDULED' && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Scheduled Publish Date &amp; Time
              </label>
              <DatePicker
                selected={scheduledAt}
                onChange={date => date && setScheduledAt(date)}
                showTimeSelect
                timeFormat="HH:mm"
                timeIntervals={15}
                dateFormat="dd MMM yyyy, h:mm aa"
                minDate={new Date()}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary"
                wrapperClassName="w-full"
              />
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark hover:bg-primary-hover disabled:opacity-50"
          >
            {saving ? 'Updating...' : 'Save Status'}
          </button>
        </div>
      </form>
    </div>
  );
}

function BookCostModal({ book, onClose, onSaved }) {
  const [costType, setCostType] = useState(COST_TYPES[0]);
  const [amount, setAmount] = useState('');
  const unitCost = useUnitCost(setAmount);
  const [date, setDate] = useState(DEFAULT_BOOK_COST_DATE);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async event => {
    event.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error('Enter an amount greater than 0.');
      return;
    }

    setSaving(true);
    try {
      await createBookCost({
        bookId: book.id,
        productionType: costType.toUpperCase(),
        amount: numericAmount,
        date,
        title: title.trim(),
        note: unitCost.withBreakdown(note),
      });
      toast.success('Book cost added.');
      onSaved();
    } catch (error) {
      toast.error(error?.message || 'Unable to add book cost.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 px-4"
      onMouseDown={event => event.target === event.currentTarget && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-cost-title"
        className="w-full max-w-lg space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 id="book-cost-title" className="font-heading text-base font-bold text-slate-900">
              Add Cost
            </h2>
            <p className="mt-1 text-xs text-slate-500">{book.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <FiX size={16} />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-slate-700">
            Cost Type *
            <select
              value={costType}
              onChange={event => setCostType(event.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900"
            >
              {COST_TYPES.map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2 sm:order-first">
            <UnitCostFields
              unitCost={unitCost}
              labelClassName="text-xs font-semibold text-slate-700"
              inputClassName="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal text-slate-900"
            />
          </div>
          <label className="text-xs font-semibold text-slate-700">
            Amount *
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={amount}
              onChange={event => {
                setAmount(event.target.value);
                unitCost.reset();
              }}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal text-slate-900"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Date *
            <input
              type="date"
              required
              value={date}
              onChange={event => setDate(event.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal text-slate-900"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Vendor / Payee
            <input
              type="text"
              value={title}
              onChange={event => setTitle(event.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal text-slate-900"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
            Note
            <textarea
              rows={3}
              value={note}
              onChange={event => setNote(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal text-slate-900"
            />
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark hover:bg-primary-hover disabled:opacity-50"
          >
            <FiPlus size={14} />
            {saving ? 'Saving...' : 'Save Cost'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function BookDetailsDashboard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bookCosts, setBookCosts] = useState([]);
  const [costsLoading, setCostsLoading] = useState(true);
  const [costsError, setCostsError] = useState('');
  const [isCostModalOpen, setIsCostModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const canManageBookCosts = ['admin', 'employee'].includes(currentUser?.role);

  const loadBookCosts = useCallback(async () => {
    if (!id || !canManageBookCosts) {
      setBookCosts([]);
      setCostsLoading(false);
      return;
    }
    setBookCosts([]);
    setCostsLoading(true);
    setCostsError('');
    try {
      const costs = await getBookProductionCosts();
      setBookCosts(costs.filter(cost => String(cost.bookId) === String(id)));
    } catch (costError) {
      setCostsError(costError?.message || "Unable to load this book's costs.");
    } finally {
      setCostsLoading(false);
    }
  }, [canManageBookCosts, id]);

  const loadBook = useCallback(async () => {
    if (!id) return;
    loadBookCosts();
    setLoading(true);
    setError('');
    try {
      const res = await booksApi.getBookById(id);
      setBook(res?.data || null);
    } catch (err) {
      setError(err?.message || 'Failed to load book details.');
      setBook(null);
    } finally {
      setLoading(false);
    }
  }, [id, loadBookCosts]);

  useEffect(() => {
    loadBook();
  }, [loadBook]);

  const bookCostTotal = useMemo(
    () => bookCosts.reduce((total, cost) => total + Number(cost.amount || 0), 0),
    [bookCosts],
  );

  const handleDelete = async () => {
    if (!book) return;
    setIsDeleting(true);
    try {
      await booksApi.deleteBook(book.id);
      toast.success('Book deleted successfully');
      navigate('/dashboard/books');
    } catch (err) {
      toast.error(err?.message || 'Failed to delete book');
      setIsDeleting(false);
      setIsDeleteModalOpen(false);
    }
  };

  const handleCopyLink = () => {
    if (!book) return;
    const url = `${window.location.origin}${getBookPath(book)}`;
    navigator.clipboard.writeText(url);
    toast.success('Public book link copied to clipboard');
  };

  if (loading) {
    return (
      <div aria-hidden="true" className="mx-auto max-w-7xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-9 w-36 bg-slate-200/80" />
          <div className="flex gap-2">
            <Skeleton className="h-9 w-24 bg-slate-200/80" />
            <Skeleton className="h-9 w-24 bg-slate-200/80" />
          </div>
        </div>
        <div className="grid gap-6 rounded-xl border border-slate-200 bg-white p-6 lg:grid-cols-[260px_1fr]">
          <Skeleton className="aspect-[3/4] w-full rounded-xl bg-slate-200/80" />
          <div className="space-y-4">
            <Skeleton className="h-7 w-2/3 bg-slate-200/80" />
            <Skeleton className="h-4 w-1/3 bg-slate-200/80" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Skeleton className="h-16 w-full rounded-xl bg-slate-200/80" />
              <Skeleton className="h-16 w-full rounded-xl bg-slate-200/80" />
              <Skeleton className="h-16 w-full rounded-xl bg-slate-200/80" />
              <Skeleton className="h-16 w-full rounded-xl bg-slate-200/80" />
            </div>
            <Skeleton className="h-24 w-full bg-slate-200/80" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-10">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white text-3xl text-rose-500">
            <FiAlertCircle />
          </div>
          <h2 className="font-heading text-2xl font-bold text-slate-900">
            Unable to Load Book
          </h2>
          <p className="mt-2 text-sm text-rose-700">{error}</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={loadBook}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-dark hover:bg-primary-hover"
            >
              <FiRefreshCw /> Retry
            </button>
            <Link
              to="/dashboard/books"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FiArrowLeft /> Back to Book Catalog
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!book) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <div className="rounded-xl border border-slate-200 bg-white p-10">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-3xl text-amber-500">
            <FiBook />
          </div>
          <h2 className="font-heading text-2xl font-bold text-dark">
            Book Not Found
          </h2>
          <p className="mt-2 text-slate-500">
            The book you are looking for does not exist or might have been
            removed.
          </p>
          <div className="mt-6">
            <Link
              to="/dashboard/books"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-dark hover:bg-primary-hover"
            >
              <FiArrowLeft /> Back to Book Catalog
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const retailPrice = Number(book.price ?? book.retailPrice ?? 0);
  const discountPercent = Number(book.discountPercent ?? book.discount ?? 0);
  const salePrice =
    book.salePrice != null
      ? Number(book.salePrice)
      : discountPercent > 0
        ? Math.round(retailPrice * (1 - discountPercent / 100))
        : retailPrice;
  const wholesalePrice =
    book.wholesalePrice != null ? Number(book.wholesalePrice) : null;
  const profitMargin =
    wholesalePrice !== null ? salePrice - wholesalePrice : null;
  const marginPercent =
    wholesalePrice && wholesalePrice > 0 && profitMargin !== null
      ? ((profitMargin / wholesalePrice) * 100).toFixed(1)
      : null;
  const stockCount = Number(book.stock || 0);
  const alertLimit = Number(book.alertLimit ?? book.lowStockLimit ?? 5);
  const coverUrl = book.coverImageUrl || book.cover || FALLBACK_COVER;
  const galleryImages = Array.isArray(book.imageUrls) ? book.imageUrls : [];
  const categoryLabel =
    book.categoryObj?.nameBn &&
    book.categoryObj?.nameEn &&
    book.categoryObj.nameEn !== book.categoryObj.nameBn
      ? `${book.categoryObj.nameBn} (${book.categoryObj.nameEn})`
      : book.category || 'General';
  const publisherLabel =
    book.publisherObj?.nameBn ||
    book.publisherObj?.nameEn ||
    book.publisher ||
    '—';

  return (
    <div className="mx-auto max-w-7xl pb-6">
      {/* Top Navigation & Actions Bar */}
      <div className="mb-3 flex flex-col gap-3 border-b border-slate-200 pb-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/dashboard/books"
            title="Back to Catalog"
            aria-label="Back to Catalog"
            className={iconBtn}
          >
            <FiArrowLeft className="text-lg" />
          </Link>
          <div className="min-w-0">
            <h1 className="break-words font-heading text-lg font-bold leading-snug text-slate-900 sm:text-2xl">
              {book.title}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <StatusBadge status={book.status || 'DRAFT'} />
              {book.availability && <StatusBadge status={book.availability} />}
              {book.isScheduled && (
                <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                  <FiClock /> Scheduled
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
          <button
            type="button"
            onClick={handleCopyLink}
            title="Copy Public Store Link"
            aria-label="Copy public store link"
            className={iconBtn}
          >
            <FiShare2 />
          </button>
          <Link
            to={getBookPath(book)}
            target="_blank"
            rel="noopener noreferrer"
            title="View in store"
            aria-label="View in store"
            className={iconBtn}
          >
            <FiExternalLink />
          </Link>
          {canManageBookCosts && (
            <button
              type="button"
              onClick={() => setIsCostModalOpen(true)}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-700"
            >
              <FiPlus size={14} />
              Add Cost
            </button>
          )}
          {currentUser?.role === 'admin' && (
            <Link
              to="/dashboard/total-cost"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <FiDollarSign size={14} />
              Total Cost
            </Link>
          )}
          <button
            type="button"
            onClick={() => setIsStatusModalOpen(true)}
            title="Update status"
            aria-label="Update status"
            className={iconBtn}
          >
            <FiSliders />
          </button>
          <Link
            to={`/dashboard/books/edit/${book.id}`}
            title="Edit book"
            aria-label="Edit book"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-bold text-dark transition hover:bg-primary-hover"
          >
            <FiEdit2 />
          </Link>
          <button
            type="button"
            onClick={() => setIsDeleteModalOpen(true)}
            title="Delete book"
            aria-label="Delete book"
            className="ml-auto inline-flex h-10 w-10 shrink-0 lg:ml-2 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 transition hover:bg-rose-50"
          >
            <FiTrash2 />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-12">
        {/* Left Column */}
        <div className="contents lg:col-span-4 lg:block lg:space-y-3">
          <div
            className={`${card} order-1 grid grid-cols-[7rem_1fr] items-center gap-3 lg:block`}
          >
            <div className="aspect-[3/4] w-full lg:mx-auto lg:max-w-[240px] overflow-hidden rounded-lg bg-slate-100 shadow-lg">
              <img
                src={coverUrl}
                alt={book.title}
                onError={e => {
                  e.currentTarget.src = FALLBACK_COVER;
                }}
                className="h-full w-full object-cover"
              />
            </div>

            {galleryImages.length > 0 && (
              <div className="order-last col-span-2 lg:mt-3">
                <p className="mb-2 text-xs font-semibold text-slate-500">
                  Gallery Images ({galleryImages.length})
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {galleryImages.map((imgUrl, idx) => (
                    <a
                      key={`${imgUrl}-${idx}`}
                      href={imgUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="aspect-square overflow-hidden rounded-md border border-slate-200 hover:border-primary"
                    >
                      <img
                        src={imgUrl}
                        alt={`Gallery ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-3 text-center lg:mt-3 lg:grid-cols-2 lg:border-t lg:border-slate-100 lg:pt-3">
              <div>
                <p className="text-xs text-slate-500">Stock Count</p>
                <p
                  className={`mt-1 text-lg font-bold ${
                    stockCount === 0
                      ? 'text-rose-600'
                      : stockCount <= alertLimit
                        ? 'text-amber-600'
                        : 'text-slate-900'
                  }`}
                >
                  {stockCount} copies
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Royalty Rate</p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {book.royaltyRate !== null && book.royaltyRate !== undefined
                    ? `${book.royaltyRate}%`
                    : '—'}
                </p>
              </div>
            </div>
          </div>

          <div className={`${card} order-3`}>
            <h2 className={heading}>Sample PDF</h2>
            {book.samplePdfUrl ? (
              <div className="flex gap-2">
                <a
                  href={book.samplePdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-slate-900 text-sm font-semibold text-white hover:bg-slate-700"
                >
                  <FiFileText /> Open PDF
                </a>
                <a
                  href={book.samplePdfUrl}
                  download
                  title="Download PDF"
                  aria-label="Download PDF"
                  className={iconBtn}
                >
                  <FiDownload />
                </a>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 py-6 text-center">
                <p className="text-sm text-slate-500">
                  No sample PDF attached for this book
                </p>
                <Link
                  to={`/dashboard/books/edit/${book.id}`}
                  className="mt-2 inline-block text-sm font-semibold text-primary-hover hover:underline"
                >
                  Attach sample PDF
                </Link>
              </div>
            )}
          </div>

          {book.scheduledAt && (
            <div className="order-1 rounded-xl border border-indigo-200 bg-indigo-50 p-3">
              <p className="flex items-center gap-2 text-sm text-indigo-700">
                <FiCalendar /> Scheduled Publication
              </p>
              <p className="mt-1 font-bold text-indigo-950">
                {formatDateTime(book.scheduledAt)}
              </p>
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="order-2 min-w-0 space-y-3 lg:col-span-8">
          <div className={card}>
            <h2 className={heading}>Book information</h2>
            <dl className="grid grid-cols-2 gap-x-3 sm:gap-x-6">
              {[
                ['Book Title', book.title || '—'],
                [
                  'Author',
                  <>
                    {book.authorName || book.author || '—'}
                    {book.authorObj?.isVerified && (
                      <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700">
                        Verified
                      </span>
                    )}
                  </>,
                ],
                ['Publisher', publisherLabel],
                ['Category / Genre', categoryLabel],
                [
                  'Total Pages',
                  book.totalPages ? `${book.totalPages} pages` : '—',
                ],
                ['Cover / Binding', book.coverType || 'PAPERBACK'],
                ['Publishing Year', book.publishYear || '—'],
                [
                  'ISBN',
                  book.isbn ? (
                    formatIsbn(book.isbn)
                  ) : (
                    <span className="text-amber-700">
                      Missing: edit the book to add it
                    </span>
                  ),
                ],
                ...(book.translatorName
                  ? [['Translator', book.translatorName]]
                  : []),
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="min-w-0 break-words border-t border-slate-100 py-2"
                >
                  <dt className="text-xs text-slate-500">{label}</dt>
                  <dd className="mt-1 text-sm font-semibold text-slate-900">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className={card}>
            <h2 className={heading}>Pricing &amp; Inventory</h2>
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-4">
              {[
                ['Regular / Retail', formatTaka(retailPrice)],
                ['Discount', `${discountPercent}%`],
                [
                  'Selling Price',
                  formatTaka(salePrice),
                  'bg-emerald-50 text-emerald-800',
                ],
                [
                  'Wholesale Price',
                  wholesalePrice !== null ? formatTaka(wholesalePrice) : '—',
                ],
              ].map(([label, value, tone = 'bg-white text-slate-900']) => (
                <div key={label} className={`p-2.5 ${tone}`}>
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">{value}</p>
                </div>
              ))}
            </div>

            {wholesalePrice !== null &&
              wholesalePrice > 0 &&
              profitMargin !== null && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-1 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                  <span className="text-slate-600">
                    Estimated Margin Per Copy
                  </span>
                  <span
                    className={`font-bold ${profitMargin >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}
                  >
                    {profitMargin >= 0 ? '+' : ''}
                    {formatTaka(profitMargin)} ({marginPercent}%)
                  </span>
                </div>
              )}

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="flex items-center gap-3">
                <FiPackage className="text-xl text-slate-400" />
                <div>
                  <p className="text-xs text-slate-500">Stock Availability</p>
                  {book.availability ? (
                    <StatusBadge status={book.availability} />
                  ) : (
                    <p className="font-semibold text-slate-900">
                      {stockCount > 0 ? 'In Stock' : 'Out of Stock'}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <FiAlertCircle className="text-xl text-slate-400" />
                <div>
                  <p className="text-xs text-slate-500">
                    Low Stock Limit Alert
                  </p>
                  <p className="font-semibold text-slate-900">
                    {alertLimit} copies
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className={card}>
            <h2 className={heading}>Product Description</h2>
            <RichTextContent
              content={book.description}
              className="max-w-none text-sm leading-relaxed text-slate-700"
              emptyFallback={
                <p className="text-sm italic text-slate-400">
                  No description provided for this book.
                </p>
              }
            />
          </div>

          {canManageBookCosts && (
            <section className={card} aria-labelledby="book-costs-heading">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 id="book-costs-heading" className={heading}>
                    Book Production Costs
                  </h2>
                  <p className="text-xs text-slate-500">
                    Total:{' '}
                    <span className="font-bold text-slate-900">
                      {formatTaka(bookCostTotal)}
                    </span>
                  </p>
                </div>
              </div>

              {costsLoading ? (
                <p className="py-5 text-center text-sm text-slate-400">
                  Loading book costs...
                </p>
              ) : costsError ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  <span>{costsError}</span>
                  <button
                    type="button"
                    onClick={loadBookCosts}
                    className="font-semibold underline"
                  >
                    Retry
                  </button>
                </div>
              ) : bookCosts.length === 0 ? (
                <p className="py-5 text-center text-sm text-slate-400">
                  No production costs recorded for this book.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-medium">Cost Type</th>
                        <th className="py-2 pr-3 text-right font-medium">Amount</th>
                        <th className="py-2 pr-3 font-medium">Date</th>
                        <th className="py-2 pr-3 font-medium">Vendor / Payee</th>
                        <th className="py-2 font-medium">Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookCosts.map((cost, index) => (
                        <tr
                          key={cost.id || cost._id || `${cost.date}-${index}`}
                          className="border-b border-slate-100 last:border-0"
                        >
                          <td className="py-2 pr-3 font-semibold text-slate-700">
                            {String(cost.productionType || 'OTHER')
                              .toLowerCase()
                              .replace(
                                /(^|_)([a-z])/g,
                                (_, separator, character) =>
                                  `${separator ? ' ' : ''}${character.toUpperCase()}`,
                              )}
                          </td>
                          <td className="whitespace-nowrap py-2 pr-3 text-right font-semibold text-slate-900">
                            {formatTaka(cost.amount)}
                          </td>
                          <td className="whitespace-nowrap py-2 pr-3 text-slate-600">
                            {formatDate(cost.date)}
                          </td>
                          <td className="py-2 pr-3 text-slate-600">
                            {cost.title || '—'}
                          </td>
                          <td className="py-2 text-slate-500">
                            {cost.note || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          <dl className="grid grid-cols-2 gap-2 px-1 text-xs sm:grid-cols-4">
            {[
              ['Published At', formatDate(book.publishedAt)],
              ['Created At', formatDate(book.createdAt)],
              ['Last Updated', formatDate(book.updatedAt || book.createdAt)],
              ['Record ID', book.id],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-slate-500">{label}</dt>
                <dd className="mt-1 break-all font-medium text-slate-700">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        title="Delete Book?"
        message={`Are you sure you want to permanently delete "${book.title}" from the catalog? This action cannot be undone.`}
        confirmLabel={isDeleting ? 'Deleting...' : 'Delete Book'}
        onConfirm={handleDelete}
        onCancel={() => setIsDeleteModalOpen(false)}
      />

      {/* Status Update Modal */}
      {isStatusModalOpen && (
        <StatusUpdateModal
          book={book}
          onClose={() => setIsStatusModalOpen(false)}
          onUpdated={updatedBook => {
            if (updatedBook) {
              setBook(prev => ({ ...prev, ...updatedBook }));
            } else {
              loadBook();
            }
          }}
        />
      )}
      {isCostModalOpen && (
        <BookCostModal
          book={book}
          onClose={() => setIsCostModalOpen(false)}
          onSaved={() => {
            setIsCostModalOpen(false);
            loadBookCosts();
          }}
        />
      )}
    </div>
  );
}

// ↓ এই তিনটা লাইন কম্পোনেন্টের বাইরে থাকবে
const card = 'rounded-xl border border-slate-200 bg-white p-3 sm:p-4';
const heading = 'mb-2 font-heading text-sm font-bold text-slate-900';
const iconBtn =
  'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900';