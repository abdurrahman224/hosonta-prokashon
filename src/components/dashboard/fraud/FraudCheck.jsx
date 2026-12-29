// import { useCallback, useEffect, useState } from 'react';
// import {
//   FiAlertTriangle,
//   FiCheckCircle,
//   FiRefreshCw,
//   FiShield,
//   FiUserPlus,
//   FiX,
// } from 'react-icons/fi';
// import { fraudApi } from '../../../features/dashboard/fraud/fraudApi';

// /* Customer fraud check (FraudBD courier history) for the order screens. */

// const RISK = {
//   low: {
//     label: 'Low risk',
//     short: 'Safe',
//     icon: FiCheckCircle,
//     pill: 'border-emerald-200 bg-emerald-50 text-emerald-700',
//     bar: 'bg-emerald-500',
//     advice: 'Most parcels to this number were delivered. Safe to ship.',
//   },
//   medium: {
//     label: 'Medium risk',
//     short: 'Caution',
//     icon: FiAlertTriangle,
//     pill: 'border-amber-200 bg-amber-50 text-amber-700',
//     bar: 'bg-amber-500',
//     advice: 'Many parcels were cancelled. Call the customer to confirm before shipping.',
//   },
//   high: {
//     label: 'High risk',
//     short: 'Risky',
//     icon: FiAlertTriangle,
//     pill: 'border-rose-200 bg-rose-50 text-rose-700',
//     bar: 'bg-rose-500',
//     advice: 'Most parcels were returned or a courier flagged this customer. Ask for advance payment or confirm by phone.',
//   },
//   new: {
//     label: 'New customer',
//     short: 'New',
//     icon: FiUserPlus,
//     pill: 'border-sky-200 bg-sky-50 text-sky-700',
//     bar: 'bg-sky-500',
//     advice: 'No courier history for this number yet. Confirm by phone if the order is large.',
//   },
// };

// const RATING_LABELS = {
//   excellent_customer: 'Excellent customer',
//   good_customer: 'Good customer',
//   moderate_customer: 'Moderate customer',
//   risky_customer: 'Risky customer',
//   new_customer: 'New customer',
// };

// const riskOf = (level) => RISK[level] ?? RISK.new;

// function fmtWhen(value) {
//   if (!value) return '';
//   const date = new Date(value);
//   return Number.isNaN(date.getTime())
//     ? ''
//     : date.toLocaleString('en-GB', {
//         day: '2-digit',
//         month: 'short',
//         hour: '2-digit',
//         minute: '2-digit',
//       });
// }

// /** Order-list cell: saved verdict as a coloured pill, or a "Check" button. */
// export function FraudBadge({ result, onClick }) {
//   const stop = (event) => {
//     event.stopPropagation();
//     onClick();
//   };
//   if (!result) {
//     return (
//       <button
//         type="button"
//         onClick={stop}
//         title="Check this customer's courier history (FraudBD)"
//         className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
//       >
//         {/* <FiShield size={11} /> Fraud check */}
//       </button>
//     );
//   }
//   const risk = riskOf(result.riskLevel);
//   const Icon = risk.icon;
//   return (
//     <button
//       type="button"
//       onClick={stop}
//       title={`${risk.label}${result.total ? ` · ${result.successRate}% delivered of ${result.total}` : ''} · checked ${fmtWhen(result.checkedAt)}`}
//       className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold transition hover:brightness-95 ${risk.pill}`}
//     >
//       <Icon size={11} />
//       {risk.short}
//       {result.total > 0 && <span className="font-medium">· {result.successRate}%</span>}
//     </button>
//   );
// }

// function Stat({ label, value, tone = 'text-slate-900' }) {
//   return (
//     <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-center">
//       <p className={`text-lg font-bold ${tone}`}>{value}</p>
//       <p className="text-[11px] text-slate-500">{label}</p>
//     </div>
//   );
// }

// function CourierLogo({ courier }) {
//   const [broken, setBroken] = useState(false);
//   if (!courier.logo || broken) {
//     return (
//       <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 text-[11px] font-bold text-slate-500">
//         {courier.name.slice(0, 1)}
//       </span>
//     );
//   }
//   return (
//     <img
//       src={courier.logo}
//       alt=""
//       referrerPolicy="no-referrer"
//       onError={() => setBroken(true)}
//       className="h-7 w-7 rounded-md border border-slate-100 bg-white object-contain"
//     />
//   );
// }

// /** Full report: verdict, totals and one line per courier. */
// export function FraudReport({ report }) {
//   const risk = riskOf(report.riskLevel);
//   const Icon = risk.icon;
//   const decided = report.success + report.cancel;
//   const successWidth = decided ? (report.success / decided) * 100 : 0;
//   const couriers = Array.isArray(report.couriers) ? report.couriers : [];

//   return (
//     <div className="space-y-4">
//       <div className={`flex items-start gap-3 rounded-xl border p-3 ${risk.pill}`}>
//         <Icon size={20} className="mt-0.5 shrink-0" />
//         <div className="min-w-0 flex-1">
//           <p className="text-sm font-bold">
//             {risk.label}
//             {decided > 0 && ` · ${report.successRate}% delivered`}
//           </p>
//           <p className="text-xs opacity-90">{risk.advice}</p>
//         </div>
//       </div>

//       <div className="grid grid-cols-3 gap-2">
//         <Stat label="Total parcels" value={report.total} />
//         <Stat label="Delivered" value={report.success} tone="text-emerald-600" />
//         <Stat label="Cancelled / returned" value={report.cancel} tone="text-rose-600" />
//       </div>

//       {decided > 0 && (
//         <div
//           className="flex h-2 overflow-hidden rounded-full bg-rose-200"
//           role="img"
//           aria-label={`${report.successRate}% delivered`}
//         >
//           <div className="bg-emerald-500" style={{ width: `${successWidth}%` }} />
//         </div>
//       )}

//       {couriers.length > 0 && (
//         <div className="overflow-hidden rounded-xl border border-slate-200">
//           <table className="w-full text-left text-sm">
//             <thead className="bg-slate-50 text-xs text-slate-500">
//               <tr>
//                 <th className="px-3 py-2 font-medium">Courier</th>
//                 <th className="px-3 py-2 text-center font-medium">Total</th>
//                 <th className="px-3 py-2 text-center font-medium">Delivered</th>
//                 <th className="px-3 py-2 text-center font-medium">Cancelled</th>
//                 <th className="px-3 py-2 text-right font-medium">Success</th>
//               </tr>
//             </thead>
//             <tbody className="divide-y divide-slate-100">
//               {couriers.map((courier) => (
//                 <tr key={courier.key}>
//                   <td className="px-3 py-2">
//                     <div className="flex items-center gap-2">
//                       <CourierLogo courier={courier} />
//                       <span className="font-medium text-slate-800">{courier.name}</span>
//                     </div>
//                   </td>
//                   {courier.type === 'rating' ? (
//                     <td colSpan={4} className="px-3 py-2 text-right text-xs text-slate-600">
//                       <span className="font-semibold">
//                         {RATING_LABELS[courier.rating] || courier.rating || 'No rating'}
//                       </span>
//                       {courier.riskLevel && courier.riskLevel !== 'unknown' && (
//                         <span> · {courier.riskLevel.replace('_', ' ')} risk</span>
//                       )}
//                     </td>
//                   ) : (
//                     <>
//                       <td className="px-3 py-2 text-center text-slate-700">{courier.total}</td>
//                       <td className="px-3 py-2 text-center text-emerald-600">{courier.success}</td>
//                       <td className="px-3 py-2 text-center text-rose-600">{courier.cancel}</td>
//                       <td className="px-3 py-2 text-right font-semibold text-slate-800">
//                         {courier.successRate == null ? '—' : `${courier.successRate}%`}
//                       </td>
//                     </>
//                   )}
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       )}
//     </div>
//   );
// }

// /**
//  * Loads and shows the fraud report for an order. Opening it uses the saved
//  * result when it is fresh; "Check again" asks FraudBD for new data.
//  */
// function useOrderFraudCheck(orderId, onResult) {
//   const [state, setState] = useState({ loading: true, report: null, error: '' });

//   const run = useCallback(
//     async (refresh) => {
//       setState((prev) => ({ ...prev, loading: true, error: '' }));
//       try {
//         const res = await fraudApi.checkOrder(orderId, { refresh });
//         setState({ loading: false, report: res?.data ?? null, error: '' });
//         if (res?.data) onResult?.(orderId, res.data);
//       } catch (err) {
//         setState((prev) => ({
//           ...prev,
//           loading: false,
//           error: err.message || 'Fraud check failed. Try again.',
//         }));
//       }
//     },
//     [orderId, onResult],
//   );

//   return { ...state, run };
// }

// function ReportFooter({ report, loading, onRefresh }) {
//   return (
//     <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
//       <span>
//         {report ? (
//           <>
//             {report.phone} · checked {fmtWhen(report.checkedAt)}
//             {report.cached && ' (saved)'}
//             {report.sandbox && (
//               <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-700">
//                 Sandbox test data
//               </span>
//             )}
//           </>
//         ) : (
//           'Data from FraudBD (Pathao, Steadfast, RedX, Paperfly)'
//         )}
//       </span>
//       <button
//         type="button"
//         onClick={onRefresh}
//         disabled={loading}
//         className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
//       >
//         <FiRefreshCw size={12} className={loading ? 'animate-spin' : ''} />
//         Check again
//       </button>
//     </div>
//   );
// }

// function ReportBody({ loading, report, error }) {
//   if (loading && !report) {
//     return (
//       <div className="space-y-3" aria-busy="true">
//         <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
//         <div className="grid grid-cols-3 gap-2">
//           {[0, 1, 2].map((i) => (
//             <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />
//           ))}
//         </div>
//         <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
//       </div>
//     );
//   }
//   return (
//     <div className="space-y-3">
//       {error && (
//         <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
//           {error}
//         </p>
//       )}
//       {report && <FraudReport report={report} />}
//     </div>
//   );
// }

// /** Pop-up opened from the order list. */
// export function FraudCheckModal({ order, onClose, onResult }) {
//   const { loading, report, error, run } = useOrderFraudCheck(order.id, onResult);

//   useEffect(() => {
//     run(false);
//   }, [run]);

//   useEffect(() => {
//     const onKey = (event) => event.key === 'Escape' && onClose();
//     window.addEventListener('keydown', onKey);
//     return () => window.removeEventListener('keydown', onKey);
//   }, [onClose]);

//   return (
//     <div
//       className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4"
//       onClick={onClose}
//     >
//       <div
//         role="dialog"
//         aria-modal="true"
//         aria-labelledby="fraud-check-title"
//         className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-xl"
//         onClick={(event) => event.stopPropagation()}
//       >
//         <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
//           <div className="min-w-0">
//             <h2 id="fraud-check-title" className="flex items-center gap-2 text-base font-bold text-slate-900">
//               <FiShield size={16} /> Customer fraud check
//             </h2>
//             <p className="truncate text-xs text-slate-500">
//               {order.displayId} · {order.customerName || 'Customer'}
//               {report?.phone || order.phone ? ` · ${report?.phone || order.phone}` : ''}
//             </p>
//           </div>
//           <button
//             type="button"
//             onClick={onClose}
//             aria-label="Close"
//             className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
//           >
//             <FiX size={18} />
//           </button>
//         </div>
//         <div className="space-y-4 px-5 py-4">
//           <ReportBody loading={loading} report={report} error={error} />
//           <ReportFooter report={report} loading={loading} onRefresh={() => run(true)} />
//         </div>
//       </div>
//     </div>
//   );
// }

// /** Inline panel for the order details screen; checks only when asked. */
// export function FraudCheckPanel({ orderId, saved, onResult }) {
//   const [opened, setOpened] = useState(false);
//   const { loading, report, error, run } = useOrderFraudCheck(orderId, onResult);

//   if (!opened) {
//     const risk = saved ? riskOf(saved.riskLevel) : null;
//     return (
//       <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3">
//         <p className="text-sm text-slate-600">
//           {risk ? (
//             <>
//               Last check: <span className="font-semibold">{risk.label}</span>
//               {saved.total > 0 && ` · ${saved.successRate}% of ${saved.total} parcels delivered`}
//             </>
//           ) : (
//             'See how many parcels to this phone were delivered or returned.'
//           )}
//         </p>
//         <button
//           type="button"
//           onClick={() => {
//             setOpened(true);
//             run(false);
//           }}
//           className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-700"
//         >
//           <FiShield size={12} /> {saved ? 'Show report' : 'Check fraud'}
//         </button>
//       </div>
//     );
//   }

//   return (
//     <div className="space-y-4">
//       <ReportBody loading={loading} report={report} error={error} />
//       <ReportFooter report={report} loading={loading} onRefresh={() => run(true)} />
//     </div>
//   );
// }

// /**
//  * Courier delivery rate of a customer's phone (FraudBD), e.g. on the user
//  * profile. Shows the saved result straight away; checking again is a click.
//  */
// export function PhoneFraudPanel({ phone }) {
//   const [state, setState] = useState({ loading: true, report: null, error: '' });

//   useEffect(() => {
//     if (!phone) return undefined;
//     let active = true;
//     fraudApi
//       .lookupPhones([phone])
//       .then((res) => {
//         if (!active) return;
//         const results = res?.data?.results || {};
//         setState({ loading: false, report: Object.values(results)[0] || null, error: '' });
//       })
//       .catch(() => active && setState({ loading: false, report: null, error: '' }));
//     return () => {
//       active = false;
//     };
//   }, [phone]);

//   const run = async (refresh) => {
//     setState((prev) => ({ ...prev, loading: true, error: '' }));
//     try {
//       const res = await fraudApi.checkPhone(phone, { refresh });
//       setState({ loading: false, report: res?.data ?? null, error: '' });
//     } catch (err) {
//       setState((prev) => ({
//         ...prev,
//         loading: false,
//         error: err.message || 'Fraud check failed. Try again.',
//       }));
//     }
//   };

//   if (!phone) return null;

//   return (
//     <section className="rounded-xl border border-slate-200 bg-white">
//       <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
//         <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
//           <FiShield size={14} /> Courier Delivery Rate
//           <span className="font-normal text-slate-400">· FraudBD · {phone}</span>
//         </h3>
//         {!state.report && !state.loading && (
//           <button
//             type="button"
//             onClick={() => run(false)}
//             className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-700"
//           >
//             <FiShield size={12} /> Check delivery rate
//           </button>
//         )}
//       </div>
//       <div className="space-y-4 p-4">
//         {!state.report && !state.loading && !state.error ? (
//           <p className="text-sm text-slate-500">
//             See how many parcels to this phone were delivered or returned across Pathao,
//             Steadfast, RedX and Paperfly.
//           </p>
//         ) : (
//           <>
//             <ReportBody loading={state.loading} report={state.report} error={state.error} />
//             {(state.report || state.error) && (
//               <ReportFooter
//                 report={state.report}
//                 loading={state.loading}
//                 onRefresh={() => run(Boolean(state.report))}
//               />
//             )}
//           </>
//         )}
//       </div>
//     </section>
//   );
// }
