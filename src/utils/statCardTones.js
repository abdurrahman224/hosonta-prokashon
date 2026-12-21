/**
 * Consistent 6-tone deep KPI card palette shared across dashboard pages.
 * Uses rich, high-contrast backgrounds with crisp white typography so every
 * metric card stands out uniformly from page to page.
 */
export const KPI_CARD_TONES = [
  {
    card: 'bg-amber-700 border-amber-800 text-white shadow-xs',
    label: 'text-white/85',
    value: 'text-white',
    muted: 'text-white/75',
    icon: 'bg-white/15 text-white',
    iconPlain: 'text-white/85',
  },
  {
    card: 'bg-sky-700 border-sky-800 text-white shadow-xs',
    label: 'text-white/85',
    value: 'text-white',
    muted: 'text-white/75',
    icon: 'bg-white/15 text-white',
    iconPlain: 'text-white/85',
  },
  {
    card: 'bg-emerald-700 border-emerald-800 text-white shadow-xs',
    label: 'text-white/85',
    value: 'text-white',
    muted: 'text-white/75',
    icon: 'bg-white/15 text-white',
    iconPlain: 'text-white/85',
  },
  {
    card: 'bg-indigo-700 border-indigo-800 text-white shadow-xs',
    label: 'text-white/85',
    value: 'text-white',
    muted: 'text-white/75',
    icon: 'bg-white/15 text-white',
    iconPlain: 'text-white/85',
  },
  {
    card: 'bg-rose-700 border-rose-800 text-white shadow-xs',
    label: 'text-white/85',
    value: 'text-white',
    muted: 'text-white/75',
    icon: 'bg-white/15 text-white',
    iconPlain: 'text-white/85',
  },
  {
    card: 'bg-teal-700 border-teal-800 text-white shadow-xs',
    label: 'text-white/85',
    value: 'text-white',
    muted: 'text-white/75',
    icon: 'bg-white/15 text-white',
    iconPlain: 'text-white/85',
  },
];

export function getKpiTone(index = 0) {
  return KPI_CARD_TONES[Math.abs(index) % KPI_CARD_TONES.length];
}
