import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  FiAlertTriangle,
  FiCheck,
  FiCheckCircle,
  FiTruck,
  FiX,
  FiXCircle,
} from 'react-icons/fi';
import { courierApi } from '../../../features/dashboard/courier/courierApi';

const BATCH_SIZE = 5;
const CLOSED_ORDER = ['cancelled', 'completed', 'returned'];
const BOOKABLE_DELIVERY = ['not_dispatched', 'ready_to_ship'];
const BADGES = {
  STEADFAST: 'bg-emerald-600 text-white',
  PATHAO: 'bg-rose-600 text-white',
};

function skipReason(row) {
  if (CLOSED_ORDER.includes(row.orderStatus)) return `Order is ${row.orderStatus}`;
  if (!BOOKABLE_DELIVERY.includes(row.deliveryStatus)) return 'Already dispatched';
  return null;
}

/**
 * Books many selected orders with one courier API. Each order uses its saved
 * address and unpaid COD amount; orders with incomplete details are reported
 * so they can be booked one by one.
 */
export default function BulkCourierDialog({ rows, onClose, onDone }) {
  const [couriers, setCouriers] = useState(null);
  const [provider, setProvider] = useState('');
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState([]);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    let active = true;
    courierApi
      .listActive()
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.data) ? res.data : [];
        setCouriers(list);
        setProvider((current) => current || list[0]?.provider || '');
      })
      .catch((error) => {
        if (!active) return;
        setCouriers([]);
        toast.error(error.message || 'Could not load couriers.');
      });
    return () => {
      active = false;
    };
  }, []);

  // Esc closes only this dialog (and never while booking).
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      if (!running) (finished ? onDone : onClose)();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [finished, onClose, onDone, running]);

  const eligible = useMemo(() => rows.filter((row) => !skipReason(row)), [rows]);
  const skipped = useMemo(
    () => rows.filter((row) => skipReason(row)).map((row) => ({ row, reason: skipReason(row) })),
    [rows],
  );
  const prepaidWithDue = eligible.filter(
    (row) => row.paymentMethod !== 'cod' && row.outstanding > 0,
  );
  const selected = couriers?.find((c) => c.provider === provider);
  const missingPathaoStore = provider === 'PATHAO' && !selected?.settings?.storeId;
  const totalCod = eligible.reduce((sum, row) => sum + (Number(row.cod) || 0), 0);

  const done = results.length;
  const booked = results.filter((r) => r.ok).length;
  const failed = done - booked;
  const progress = eligible.length ? Math.round((done / eligible.length) * 100) : 0;

  const start = async () => {
    setRunning(true);
    setResults([]);
    const ids = eligible.map((row) => row.id);
    const labelById = new Map(eligible.map((row) => [row.id, row.displayId]));
    const all = [];
    for (let i = 0; i < ids.length; i += BATCH_SIZE) {
      const batch = ids.slice(i, i + BATCH_SIZE);
      try {
        const res = await courierApi.bulkCreateShipments({ provider, orderIds: batch });
        const list = Array.isArray(res?.data?.results) ? res.data.results : [];
        all.push(
          ...batch.map((id) => {
            const result = list.find((r) => r.orderId === id);
            return result
              ? { ...result, label: result.orderNo || labelById.get(id) }
              : { orderId: id, label: labelById.get(id), ok: false, message: 'No response' };
          }),
        );
      } catch (error) {
        all.push(
          ...batch.map((id) => ({
            orderId: id,
            label: labelById.get(id),
            ok: false,
            message: error.message || 'Request failed',
          })),
        );
      }
      setResults([...all]);
    }
    setRunning(false);
    setFinished(true);
    const okCount = all.filter((r) => r.ok).length;
    const failCount = all.length - okCount;
    if (failCount === 0) toast.success(`${okCount} parcel${okCount === 1 ? '' : 's'} booked.`);
    else toast.error(`${okCount} booked, ${failCount} failed. See the list for reasons.`);
  };

  const close = () => {
    if (running) return;
    if (finished) onDone();
    else onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 px-3 py-6"
      onClick={close}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <FiTruck /> Bulk send to courier
            </h3>
            <p className="text-xs text-slate-500">{rows.length} orders selected</p>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={running}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
            aria-label="Close"
          >
            <FiX />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm">
          {couriers === null ? (
            <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
          ) : couriers.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 px-3 py-3 text-slate-500">
              No courier API is active. An admin can enable Steadfast or Pathao in
              Courier Integration.
            </p>
          ) : (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                {couriers.map((courier) => {
                  const active = courier.provider === provider;
                  return (
                    <button
                      key={courier.provider}
                      type="button"
                      disabled={running || finished}
                      onClick={() => setProvider(courier.provider)}
                      className={`flex items-center gap-3 rounded-xl border-2 p-3 text-left transition disabled:cursor-not-allowed ${
                        active ? 'border-blue-500 bg-blue-50/60' : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span className={`flex h-9 w-9 items-center justify-center rounded-lg font-bold ${BADGES[courier.provider]}`}>
                        {courier.label.charAt(0)}
                      </span>
                      <span className="flex-1 text-sm font-semibold text-slate-900">
                        {courier.label}
                        {courier.sandbox && (
                          <span className="ml-1 text-[11px] font-normal text-violet-600">Sandbox</span>
                        )}
                      </span>
                      {active && <FiCheck className="text-blue-600" />}
                    </button>
                  );
                })}
              </div>

              {!finished && !running && (
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                    <p className="text-xl font-bold text-emerald-700">{eligible.length}</p>
                    <p className="text-[11px] text-emerald-700">will be booked</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xl font-bold text-slate-700">{skipped.length}</p>
                    <p className="text-[11px] text-slate-500">skipped</p>
                  </div>
                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-3">
                    <p className="text-xl font-bold text-blue-700">৳{totalCod.toLocaleString('en-US')}</p>
                    <p className="text-[11px] text-blue-700">COD to collect</p>
                  </div>
                </div>
              )}

              {missingPathaoStore && (
                <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <FiAlertTriangle className="mt-0.5 shrink-0" />
                  Set a default Pathao pickup store in Courier Integration first. City and zone
                  are detected from each address.
                </p>
              )}

              {!finished && !running && prepaidWithDue.length > 0 && (
                <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <FiAlertTriangle className="mt-0.5 shrink-0" />
                  {prepaidWithDue.length} non-COD order{prepaidWithDue.length > 1 ? 's have' : ' has'} an
                  unpaid balance but will be sent with ৳0 to collect. Book those one by one if the
                  rider should collect money.
                </p>
              )}

              {!finished && !running && skipped.length > 0 && (
                <details className="text-xs text-slate-500">
                  <summary className="cursor-pointer select-none">Why {skipped.length} are skipped</summary>
                  <ul className="mt-1 space-y-0.5">
                    {skipped.map(({ row, reason }) => (
                      <li key={row.id}>
                        {row.displayId} — {reason}
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              {(running || finished) && (
                <div className="space-y-3">
                  <div>
                    <div className="mb-1 flex justify-between text-xs text-slate-600">
                      <span>
                        {running ? 'Booking…' : 'Finished'} {done}/{eligible.length}
                      </span>
                      <span>
                        <span className="text-emerald-700">{booked} booked</span>
                        {failed > 0 && <span className="text-rose-600"> · {failed} failed</span>}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                  <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 text-xs">
                    {results.map((result) => (
                      <li key={result.orderId} className="flex items-start gap-2 px-3 py-2">
                        {result.ok ? (
                          <FiCheckCircle className="mt-0.5 shrink-0 text-emerald-600" />
                        ) : (
                          <FiXCircle className="mt-0.5 shrink-0 text-rose-600" />
                        )}
                        <span className="w-28 shrink-0 font-semibold text-slate-800">{result.label}</span>
                        <span className={`flex-1 ${result.ok ? 'text-slate-600' : 'text-rose-700'}`}>
                          {result.ok
                            ? `Consignment ${result.consignmentId}${
                                result.trackingCode ? ` · ${result.trackingCode}` : ''
                              } · COD ৳${Number(result.codAmount || 0).toLocaleString('en-US')}`
                            : result.message}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>

        <footer className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
          {finished ? (
            <button
              type="button"
              onClick={onDone}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-dark hover:bg-primary-hover"
            >
              Done
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={close}
                disabled={running}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={start}
                disabled={
                  running || !provider || !eligible.length || missingPathaoStore || !couriers?.length
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-dark hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FiTruck size={14} />
                {running ? 'Booking…' : `Book ${eligible.length} parcel${eligible.length === 1 ? '' : 's'}`}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
