export default function SupportStatusLine({ staffOnline, className = 'text-[11px]' }) {
  if (staffOnline === true) {
    return (
      <p className={`flex items-center gap-1 text-emerald-600 ${className}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        সাপোর্ট টিম অনলাইনে আছে
      </p>
    )
  }
  return (
    <p className={`text-slate-500 ${className}`}>
      {staffOnline === false
        ? 'এখন কেউ অনলাইনে নেই — মেসেজ রাখুন, দ্রুত উত্তর দেব'
        : 'সাধারণত কয়েক মিনিটের মধ্যে উত্তর দিই'}
    </p>
  )
}
