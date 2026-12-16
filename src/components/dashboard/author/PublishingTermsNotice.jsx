import { FiAlertCircle, FiArrowRight } from 'react-icons/fi'
import { Link } from 'react-router-dom'

/** Shown to an author who has not agreed to the publishing terms yet. */
export default function PublishingTermsNotice() {
  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="flex items-start gap-2">
        <FiAlertCircle className="mt-0.5 shrink-0" />
        <span>
          পাণ্ডুলিপি জমা দেওয়ার আগে প্রকাশনা শর্তাবলী পড়ে সম্মতি দিন। সম্মতি
          দেওয়ার পর পাণ্ডুলিপি জমা ও দেখা যাবে।
        </span>
      </p>
      <Link
        to="/dashboard/publishing-terms"
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-600"
      >
        শর্তাবলী দেখুন <FiArrowRight />
      </Link>
    </div>
  )
}
