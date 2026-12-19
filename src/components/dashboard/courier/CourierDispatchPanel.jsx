import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  FiCheck,
  FiCopy,
  FiExternalLink,
  FiPackage,
  FiSlash,
  FiRefreshCw,
  FiSend,
  FiTruck,
  FiX,
} from 'react-icons/fi';
import { Link } from 'react-router-dom';
import {
  COURIER_PROVIDERS,
  courierApi,
  courierStatusTone,
  formatTaka,
} from '../../../features/dashboard/courier/courierApi';
import { ordersApi } from '../../../features/dashboard/employee/ordersApi';
import ChargeEstimate from './ChargeEstimate';

const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-400';
const btnBase =
  'inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50';
const btnOutline = `${btnBase} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const btnPrimary = `${btnBase} bg-primary text-dark hover:bg-primary-hover`;

const TONES = {
  slate: 'border-slate-200 bg-slate-50 text-slate-600',
  blue: 'border-blue-200 bg-blue-50 text-blue-700',
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  amber: 'border-amber-200 bg-amber-50 text-amber-700',
  rose: 'border-rose-200 bg-rose-50 text-rose-700',
};
const BADGES = {
  STEADFAST: 'bg-emerald-600 text-white',
  PATHAO: 'bg-rose-600 text-white',
};

const CLOSED_ORDER = ['cancelled', 'completed', 'returned'];

function isFailedCourierStatus(status) {
  return /fail|cancel|return/i.test(String(status || ''));
}

function normalizePhone(value) {
  return String(value || '')
    .replace(/[\s-]/g, '')
    .replace(/^\+?88/, '');
}
const isBdPhone = (value) => /^01[3-9]\d{8}$/.test(normalizePhone(value));

function fmtDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
}

function CopyValue({ value }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="text-slate-400">—</span>;
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(String(value)).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-slate-800 hover:text-blue-600"
      title="Copy"
    >
      {value}
      {copied ? <FiCheck size={12} className="text-emerald-600" /> : <FiCopy size={11} />}
    </button>
  );
}

function CancelParcelForm({ shipment, busy, orderClosed, onConfirm, onClose }) {
  const meta = COURIER_PROVIDERS[shipment.provider] || {};
  const viaApi = Boolean(meta.cancelViaApi);
  const [reason, setReason] = useState('');
  const [cancelOrder, setCancelOrder] = useState(false);
  const [inPanel, setInPanel] = useState(false);
  const blocked = busy || (!viaApi && !inPanel);

  return (
    <div className="space-y-2.5 rounded-lg border border-rose-200 bg-rose-50/60 p-3 text-[11px]">
      <p className="font-semibold text-rose-800">Cancel this parcel?</p>
      {viaApi ? (
        <p className="text-slate-600">
          {shipment.label} will be asked to cancel consignment{' '}
          <b className="font-mono">{shipment.consignmentId}</b>. This only works before the
          rider picks it up.
        </p>
      ) : (
        <ol className="list-decimal space-y-0.5 pl-4 text-slate-600">
          <li>
            {shipment.label} has no cancel API. Open the {meta.panelName || `${shipment.label} panel`}{' '}
            and cancel consignment <b className="font-mono">{shipment.consignmentId}</b>.
          </li>
          <li>Then confirm here — the order is freed so it can be booked again.</li>
        </ol>
      )}
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={200}
        placeholder="Reason (optional) — e.g. customer cancelled"
        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:border-rose-400"
      />
      {!orderClosed && (
        <label className="flex items-start gap-2 text-slate-700">
          <input
            type="checkbox"
            checked={cancelOrder}
            onChange={(e) => setCancelOrder(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            Also cancel the order <span className="text-slate-400">(items go back to stock)</span>
          </span>
        </label>
      )}
      <label className="flex items-start gap-2 text-slate-700">
        <input
          type="checkbox"
          checked={inPanel}
          onChange={(e) => setInPanel(e.target.checked)}
          className="mt-0.5"
        />
        <span>
          {viaApi
            ? `Already cancelled in the ${shipment.label} panel (don't call the API)`
            : `I have cancelled it in the ${shipment.label} panel`}
        </span>
      </label>
      <div className="flex justify-end gap-2 pt-0.5">
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="rounded-lg px-2.5 py-1.5 font-semibold text-slate-500 hover:bg-white"
        >
          Keep parcel
        </button>
        <button
          type="button"
          disabled={blocked}
          onClick={() => onConfirm({ reason, cancelOrder: cancelOrder && !orderClosed, cancelledInPanel: inPanel })}
          className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FiSlash size={12} /> {busy ? 'Cancelling…' : 'Cancel parcel'}
        </button>
      </div>
    </div>
  );
}

function ShipmentCard({ shipment, canCancel, orderClosed, busy, onSync, onCancel }) {
  const tone = courierStatusTone(shipment.courierStatus);
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-2">
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm font-bold ${BADGES[shipment.provider] || 'bg-slate-700 text-white'}`}
        >
          {shipment.label?.charAt(0) || '?'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">{shipment.label}</p>
          <p className="text-[11px] text-slate-400">
            Booked {fmtDateTime(shipment.createdAt)}
          </p>
        </div>
        <span
          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${TONES[tone.tone]}`}
        >
          {String(tone.label).replace(/_/g, ' ')}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
        <div>
          <dt className="text-slate-400">Consignment</dt>
          <dd><CopyValue value={shipment.consignmentId} /></dd>
        </div>
        <div>
          <dt className="text-slate-400">Tracking code</dt>
          <dd><CopyValue value={shipment.trackingCode} /></dd>
        </div>
        <div>
          <dt className="text-slate-400">COD amount</dt>
          <dd className="font-semibold text-slate-800">{formatTaka(shipment.codAmount)}</dd>
        </div>
        <div>
          <dt className="text-slate-400">Delivery fee</dt>
          <dd className="font-semibold text-slate-800">
            {shipment.deliveryFee != null ? formatTaka(shipment.deliveryFee) : '—'}
          </dd>
        </div>
      </dl>

      {confirming && canCancel ? (
        <CancelParcelForm
          shipment={shipment}
          busy={busy}
          orderClosed={orderClosed}
          onClose={() => setConfirming(false)}
          onConfirm={onCancel}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
          <button type="button" disabled={busy} onClick={onSync} className={`${btnOutline} px-2.5 py-1.5 text-xs`}>
            <FiRefreshCw size={12} className={busy ? 'animate-spin' : ''} /> Refresh status
          </button>
          {shipment.trackingUrl && (
            <a
              href={shipment.trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${btnOutline} px-2.5 py-1.5 text-xs`}
            >
              <FiExternalLink size={12} /> Track
            </a>
          )}
          {canCancel && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirming(true)}
              className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
              title="Cancel before the rider picks it up"
            >
              <FiSlash size={11} /> Cancel parcel
            </button>
          )}
        </div>
      )}
      {shipment.lastSyncedAt && (
        <p className="text-[10px] text-slate-400">
          Last checked {fmtDateTime(shipment.lastSyncedAt)}
        </p>
      )}
    </div>
  );
}

function OptionSelect({ label, value, onChange, options, loading, disabled, placeholder }) {
  return (
    <label className="block text-xs">
      <span className="mb-1 block font-semibold text-slate-600">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled || loading}
        className={inputCls}
      >
        {/* keyed so the text refreshes when loading ends */}
        <option key={loading ? 'loading' : 'ready'} value="">
          {loading ? 'Loading…' : placeholder}
        </option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Loads a Pathao list for `key`; loading is derived from the key. */
function usePathaoList(loader, key) {
  const [state, setState] = useState({ key: null, items: [] });
  useEffect(() => {
    if (!key) return undefined;
    let active = true;
    loader(key)
      .then((res) => {
        if (active) setState({ key, items: Array.isArray(res?.data) ? res.data : [] });
      })
      .catch((error) => {
        if (!active) return;
        setState({ key, items: [] });
        toast.error(error.message || 'Could not load Pathao data.');
      });
    return () => {
      active = false;
    };
  }, [loader, key]);
  if (!key) return { items: [], loading: false };
  return state.key === key
    ? { items: state.items, loading: false }
    : { items: [], loading: true };
}

const loadStores = () => courierApi.getPathaoStores();
const loadCities = () => courierApi.getPathaoCities();
const loadZones = (cityId) => courierApi.getPathaoZones(cityId);
const loadAreas = (zoneId) => courierApi.getPathaoAreas(zoneId);

function SendToCourierModal({ row, fulfillment, couriers, isAdmin, onClose, onBooked }) {
  const [provider, setProvider] = useState(couriers[0]?.provider || '');
  const selected = couriers.find((c) => c.provider === provider);
  const isPathao = provider === 'PATHAO';
  const defaults = selected?.settings || {};

  const itemSummary = useMemo(
    () =>
      (fulfillment.orderItems || row.order.items || [])
        .map((item) => `${item.titleSnapshot || item.title} x${item.quantity ?? 1}`)
        .join(', ')
        .slice(0, 250),
    [fulfillment.orderItems, row.order.items],
  );

  const parcelItems = fulfillment.orderItems || [];
  const parcelTotal =
    parcelItems.reduce(
      (sum, item) =>
        sum +
        Number(item.lineTotal ?? Number(item.unitPrice || 0) * Number(item.quantity || 0)),
      0,
    ) + Number(fulfillment.deliveryCharge || 0);
  const total = Number(row.order.total ?? row.order.totalAmount ?? 0);
  const due = Number(row.order.dueAmount ?? row.cod ?? 0);
  const defaultCod =
    String(row.order.paymentMethod || row.paymentMethod).toUpperCase() === 'COD'
      ? total > 0
        ? Math.min(due, Math.round(((parcelTotal * due) / total) * 100) / 100)
        : due
      : 0;

  const [form, setForm] = useState({
    recipientName: row.order.customerName || '',
    recipientPhone: normalizePhone(row.order.phone),
    alternativePhone: '',
    recipientAddress: row.order.address || '',
    codAmount: String(defaultCod),
    note: row.order.note || '',
    itemDescription: itemSummary,
  });
  const [pathao, setPathao] = useState({
    storeId: '',
    cityId: '',
    zoneId: '',
    areaId: '',
    deliveryType: '',
    itemType: '',
    itemWeight: '',
  });
  // Steadfast takes no weight or zone; both only feed the charge estimate.
  const [estimate, setEstimate] = useState({ zone: '', weight: '0.5' });
  const [submitting, setSubmitting] = useState(false);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const setP = (key) => (value) => setPathao((p) => ({ ...p, [key]: value }));

  const stores = usePathaoList(loadStores, isPathao ? 'stores' : null);
  const cities = usePathaoList(loadCities, isPathao ? 'cities' : null);
  const zones = usePathaoList(loadZones, isPathao ? pathao.cityId : '');
  const areas = usePathaoList(loadAreas, isPathao ? pathao.zoneId : '');

  const storeId = pathao.storeId || String(defaults.storeId || '');
  const deliveryType = pathao.deliveryType || String(defaults.deliveryType || 48);
  const itemType = pathao.itemType || String(defaults.itemType || 2);
  const itemWeight = pathao.itemWeight || String(defaults.itemWeight || 0.5);

  const codValue = Number(form.codAmount);
  const codAmount =
    form.codAmount !== '' && Number.isFinite(codValue) && codValue >= 0
      ? Math.round(codValue * 100) / 100
      : null;
  let quoteParams = null;
  let quoteHint = 'Enter the cash to collect to see the charge.';
  if (provider && codAmount !== null) {
    if (isPathao) {
      const weight = Number(itemWeight);
      if (storeId && pathao.cityId && pathao.zoneId) {
        quoteParams = {
          provider,
          codAmount,
          storeId: Number(storeId),
          cityId: Number(pathao.cityId),
          zoneId: Number(pathao.zoneId),
          deliveryType: Number(deliveryType),
          itemType: Number(itemType),
          ...(weight >= 0.5 && weight <= 10 ? { itemWeight: weight } : {}),
        };
      } else {
        quoteHint = "Choose the pickup store, city and zone to see Pathao's charge.";
      }
    } else {
      const weight = Number(estimate.weight);
      quoteParams = {
        provider,
        codAmount,
        ...(estimate.zone
          ? { zone: estimate.zone }
          : { address: form.recipientAddress.trim().slice(0, 300) }),
        ...(weight >= 0.1 && weight <= 30 ? { itemWeight: weight } : {}),
      };
    }
  }

  // Esc closes only this dialog, not the order modal underneath.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      if (!submitting) onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose, submitting]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const phone = normalizePhone(form.recipientPhone);
    const altPhone = normalizePhone(form.alternativePhone);
    const cod = Number(form.codAmount);
    if (form.recipientName.trim().length < 2) return toast.error('Enter the recipient name.');
    if (!isBdPhone(phone)) return toast.error('Phone must be an 11-digit number like 017XXXXXXXX.');
    if (altPhone && !isBdPhone(altPhone)) return toast.error('Alternative phone is not valid.');
    if (form.recipientAddress.trim().length < 10) return toast.error('Address must be at least 10 characters.');
    if (!Number.isFinite(cod) || cod < 0) return toast.error('COD amount must be 0 or more.');
    if (isPathao && !storeId) return toast.error('Choose a Pathao pickup store.');
    if (isPathao && (pathao.cityId || pathao.zoneId) && !(pathao.cityId && pathao.zoneId)) {
      return toast.error('Choose both city and zone, or leave both empty for auto-detect.');
    }

    setSubmitting(true);
    try {
      const body = {
        orderId: row.id,
        fulfillmentId: fulfillment.id,
        provider,
        recipientName: form.recipientName.trim(),
        recipientPhone: phone,
        recipientAddress: form.recipientAddress.trim(),
        codAmount: Math.round(cod * 100) / 100,
        ...(form.note.trim() ? { note: form.note.trim() } : {}),
        ...(form.itemDescription.trim() ? { itemDescription: form.itemDescription.trim() } : {}),
        ...(!isPathao && altPhone ? { alternativePhone: altPhone } : {}),
        ...(isPathao
          ? {
              storeId: Number(storeId),
              deliveryType: Number(deliveryType),
              itemType: Number(itemType),
              itemWeight: Number(itemWeight),
              ...(pathao.cityId ? { cityId: Number(pathao.cityId) } : {}),
              ...(pathao.zoneId ? { zoneId: Number(pathao.zoneId) } : {}),
              ...(pathao.areaId ? { areaId: Number(pathao.areaId) } : {}),
            }
          : {}),
      };
      const res = await courierApi.createShipment(body);
      const shipment = res?.data?.shipment;
      toast.success(
        `Parcel booked with ${selected?.label}. Consignment ${shipment?.consignmentId || ''}`.trim(),
      );
      onBooked(res?.data);
    } catch (error) {
      toast.error(error.message || 'Could not book the parcel.');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/50 px-3 py-6"
      onClick={() => !submitting && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <FiTruck /> Send to Courier
            </h3>
            <p className="text-xs text-slate-500">Order {row.displayId}</p>
            <p className="mt-1 text-xs font-semibold text-amber-700">
              {fulfillment.type === 'PRE_ORDER' ? 'Pre-order parcel' : 'Standard parcel'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <FiX />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <div className="grid gap-2 sm:grid-cols-2">
            {couriers.map((courier) => {
              const active = courier.provider === provider;
              return (
                <button
                  key={courier.provider}
                  type="button"
                  onClick={() => setProvider(courier.provider)}
                  className={`flex items-center gap-3 rounded-xl border-2 p-3 text-left transition ${
                    active ? 'border-blue-500 bg-blue-50/60' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg font-bold ${BADGES[courier.provider]}`}
                  >
                    {courier.label.charAt(0)}
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-semibold text-slate-900">{courier.label}</span>
                    <span className="block text-[11px] text-slate-500">
                      {COURIER_PROVIDERS[courier.provider]?.tagline}
                      {courier.sandbox ? ' · Sandbox' : ''}
                    </span>
                  </span>
                  {active && <FiCheck className="text-blue-600" />}
                </button>
              );
            })}
          </div>

          <section className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="mb-1 block font-semibold text-slate-600">Recipient name *</span>
              <input value={form.recipientName} onChange={(e) => set('recipientName')(e.target.value)} maxLength={100} className={inputCls} />
            </label>
            <label className="block text-xs">
              <span className="mb-1 block font-semibold text-slate-600">Phone *</span>
              <input value={form.recipientPhone} onChange={(e) => set('recipientPhone')(e.target.value)} placeholder="017XXXXXXXX" inputMode="tel" className={inputCls} />
            </label>
            {!isPathao && (
              <label className="block text-xs">
                <span className="mb-1 block font-semibold text-slate-600">Alternative phone</span>
                <input value={form.alternativePhone} onChange={(e) => set('alternativePhone')(e.target.value)} placeholder="Optional" inputMode="tel" className={inputCls} />
              </label>
            )}
            <label className="block text-xs">
              <span className="mb-1 block font-semibold text-slate-600">Cash to collect (৳) *</span>
              <input type="number" min="0" step="1" value={form.codAmount} onChange={(e) => set('codAmount')(e.target.value)} className={inputCls} />
              <span className="mt-1 block text-[11px] text-slate-400">
                {Number(row.cod) > 0 ? 'Prefilled with the unpaid COD amount.' : 'Order is prepaid — 0 means nothing is collected.'}
              </span>
            </label>
            {!isPathao && (
              <label className="block text-xs">
                <span className="mb-1 block font-semibold text-slate-600">Parcel weight (kg)</span>
                <input
                  type="number"
                  min="0.1"
                  max="30"
                  step="0.1"
                  value={estimate.weight}
                  onChange={(e) => setEstimate((v) => ({ ...v, weight: e.target.value }))}
                  className={inputCls}
                />
                <span className="mt-1 block text-[11px] text-slate-400">Used for the charge estimate only.</span>
              </label>
            )}
            <label className="block text-xs sm:col-span-2">
              <span className="mb-1 block font-semibold text-slate-600">Full address *</span>
              <textarea value={form.recipientAddress} onChange={(e) => set('recipientAddress')(e.target.value)} rows={2} maxLength={220} className={`${inputCls} h-auto py-2`} />
            </label>
          </section>

          {isPathao && (
            <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs font-semibold text-slate-700">Pathao details</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <OptionSelect label="Pickup store *" value={storeId} onChange={setP('storeId')} options={stores.items} loading={stores.loading} placeholder="Choose store" />
                <label className="block text-xs">
                  <span className="mb-1 block font-semibold text-slate-600">Weight (kg)</span>
                  <input type="number" min="0.5" max="10" step="0.1" value={itemWeight} onChange={(e) => setP('itemWeight')(e.target.value)} className={inputCls} />
                </label>
                <OptionSelect
                  label="City"
                  value={pathao.cityId}
                  onChange={(v) => setPathao((p) => ({ ...p, cityId: v, zoneId: '', areaId: '' }))}
                  options={cities.items}
                  loading={cities.loading}
                  placeholder="Auto-detect from address"
                />
                <OptionSelect
                  label="Zone"
                  value={pathao.zoneId}
                  onChange={(v) => setPathao((p) => ({ ...p, zoneId: v, areaId: '' }))}
                  options={zones.items}
                  loading={zones.loading}
                  disabled={!pathao.cityId}
                  placeholder={pathao.cityId ? 'Choose zone' : 'Choose a city first'}
                />
                <OptionSelect label="Area (optional)" value={pathao.areaId} onChange={setP('areaId')} options={areas.items} loading={areas.loading} disabled={!pathao.zoneId} placeholder="Optional" />
                <label className="block text-xs">
                  <span className="mb-1 block font-semibold text-slate-600">Delivery type</span>
                  <select value={deliveryType} onChange={(e) => setP('deliveryType')(e.target.value)} className={inputCls}>
                    <option value="48">Normal delivery</option>
                    <option value="12">On-demand delivery</option>
                  </select>
                </label>
                <label className="block text-xs">
                  <span className="mb-1 block font-semibold text-slate-600">Item type</span>
                  <select value={itemType} onChange={(e) => setP('itemType')(e.target.value)} className={inputCls}>
                    <option value="2">Parcel</option>
                    <option value="1">Document</option>
                  </select>
                </label>
              </div>
            </section>
          )}

          {provider && (
            <ChargeEstimate
              params={quoteParams}
              hint={quoteHint}
              isAdmin={isAdmin}
              showZone={!isPathao}
              zone={estimate.zone}
              onZoneChange={(zone) => setEstimate((v) => ({ ...v, zone }))}
            />
          )}

          <section className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="mb-1 block font-semibold text-slate-600">Items</span>
              <textarea value={form.itemDescription} onChange={(e) => set('itemDescription')(e.target.value)} rows={2} maxLength={250} className={`${inputCls} h-auto py-2`} />
            </label>
            <label className="block text-xs">
              <span className="mb-1 block font-semibold text-slate-600">Note for rider</span>
              <textarea value={form.note} onChange={(e) => set('note')(e.target.value)} rows={2} maxLength={250} placeholder="e.g. Call before delivery" className={`${inputCls} h-auto py-2`} />
            </label>
          </section>
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
          <p className="text-[11px] text-slate-500">
            The parcel is created at {selected?.label || 'the courier'} immediately.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} disabled={submitting} className={btnOutline}>
              Cancel
            </button>
            <button type="submit" disabled={submitting || !provider} className={btnPrimary}>
              <FiSend size={14} /> {submitting ? 'Booking…' : 'Book parcel'}
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}

/**
 * Courier API section of the order details modal: shows the booked parcel
 * (with status sync) or lets staff book one with an active courier.
 */
export default function CourierDispatchPanel({ row, isAdmin, onOrderUpdated }) {
  const [shipments, setShipments] = useState([]);
  const [couriers, setCouriers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [selectedFulfillment, setSelectedFulfillment] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      courierApi.listShipments({ orderId: row.id, limit: 20 }),
      courierApi.listActive(),
    ]).then(([shipmentRes, courierRes]) => {
      if (!active) return;
      setShipments(
        shipmentRes.status === 'fulfilled' && Array.isArray(shipmentRes.value?.data)
          ? shipmentRes.value.data
          : [],
      );
      setCouriers(
        courierRes.status === 'fulfilled' && Array.isArray(courierRes.value?.data)
          ? courierRes.value.data
          : [],
      );
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [row.id]);

  const activeShipments = shipments.filter((s) => !s.isCancelled);
  const cancelled = shipments.filter((s) => s.isCancelled);
  const orderClosed = CLOSED_ORDER.includes(row.orderStatus);
  const bookedFulfillmentIds = new Set(
    activeShipments
      .filter((shipment) => !isFailedCourierStatus(shipment.courierStatus))
      .map((shipment) => shipment.fulfillmentId)
      .filter(Boolean),
  );
  const bookableFulfillments = (row.order.fulfillments || []).filter(
    (fulfillment) =>
      fulfillment.status === 'READY_TO_SHIP' &&
      fulfillment.stockReserved &&
      !bookedFulfillmentIds.has(fulfillment.id),
  );
  const retryableFulfillments = (row.order.fulfillments || []).filter(
    (fulfillment) =>
      fulfillment.status === 'FAILED' && fulfillment.stockReserved,
  );
  const canBook =
    !CLOSED_ORDER.includes(row.orderStatus) &&
    bookableFulfillments.length > 0;

  const applyResult = (result) => {
    if (result?.order) onOrderUpdated?.(result.order);
    if (result?.shipment) {
      setShipments((list) => {
        const rest = list.filter((s) => s.id !== result.shipment.id);
        return [result.shipment, ...rest];
      });
    }
  };

  const handleSync = async (shipment) => {
    setBusy(true);
    try {
      const res = await courierApi.syncShipment(shipment.id);
      applyResult(res?.data);
      const applied = res?.data?.applied || [];
      const status = res?.data?.courierStatus;
      toast.success(
        applied.length
          ? `Updated from ${shipment.label}: ${status}`
          : `${shipment.label} status: ${status || 'no change'}`,
      );
    } catch (error) {
      toast.error(error.message || 'Could not refresh the courier status.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (shipment, options) => {
    setBusy(true);
    try {
      const res = await courierApi.cancelShipment(shipment.id, options);
      const result = res?.data || {};
      applyResult(result);
      toast.success(
        result.orderCancelled
          ? 'Parcel and order cancelled. Items are back in stock.'
          : 'Parcel cancelled. You can book this order again.',
      );
      if (options.cancelOrder && !result.orderCancelled) {
        toast.error(`The order was not cancelled: ${result.orderMessage || 'unknown reason'}`);
      }
    } catch (error) {
      toast.error(error.message || 'Could not cancel the parcel.');
    } finally {
      setBusy(false);
    }
  };

  const handleRetry = async (fulfillment) => {
    setBusy(true);
    try {
      const res = await ordersApi.retryFailedFulfillment(
        row.id,
        fulfillment.id,
      );
      if (res?.data) onOrderUpdated?.(res.data);
      toast.success('Failed parcel is ready to book again.');
    } catch (error) {
      toast.error(error.message || 'Could not retry this parcel.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 font-semibold text-slate-800">
          <FiPackage /> Courier Parcel
        </p>
        {isAdmin && (
          <Link to="/dashboard/courier-settings" className="text-[11px] font-semibold text-blue-600 hover:underline">
            Courier settings
          </Link>
        )}
      </div>

      {loading ? (
        <div className="h-20 animate-pulse rounded-lg bg-slate-200/70" />
      ) : activeShipments.length > 0 ||
        canBook ||
        (!orderClosed && retryableFulfillments.length > 0) ? (
        <div className="space-y-3">
          {activeShipments.map((shipment) => {
            const fulfillment = (row.order.fulfillments || []).find(
              (group) => group.id === shipment.fulfillmentId,
            );
            return (
              <div key={shipment.id} className="space-y-1">
                <p className="text-[11px] font-semibold text-slate-500">
                  {fulfillment?.type === 'PRE_ORDER'
                    ? 'Pre-order parcel'
                    : 'Standard parcel'}
                </p>
                {fulfillment?.status === 'FAILED' && !orderClosed && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRetry(fulfillment)}
                    className={`${btnOutline} w-full border-amber-300 text-amber-800`}
                  >
                    <FiRefreshCw size={13} /> Prepare failed parcel for retry
                  </button>
                )}
                <ShipmentCard
                  shipment={shipment}
                  busy={busy}
                  canCancel={
                    fulfillment?.status === 'READY_TO_SHIP' &&
                    !isFailedCourierStatus(shipment.courierStatus)
                  }
                  orderClosed={orderClosed}
                  onSync={() => handleSync(shipment)}
                  onCancel={(options) => handleCancel(shipment, options)}
                />
              </div>
            );
          })}
          {!orderClosed &&
            retryableFulfillments.map((fulfillment) => (
              <button
                key={fulfillment.id}
                type="button"
                disabled={busy}
                onClick={() => handleRetry(fulfillment)}
                className={`${btnOutline} w-full border-amber-300 text-amber-800`}
              >
                <FiRefreshCw size={13} /> Retry{' '}
                {fulfillment.type === 'PRE_ORDER' ? 'pre-order' : 'standard'} parcel
              </button>
            ))}
          {canBook &&
            (couriers.length ? (
              <div className="space-y-2">
                <p className="text-slate-500">
                  Send each ready parcel separately with {couriers.map((c) => c.label).join(' or ')}.
                </p>
                {bookableFulfillments.map((fulfillment) => (
                  <button
                    key={fulfillment.id}
                    type="button"
                    onClick={() => {
                      setSelectedFulfillment(fulfillment);
                      setShowModal(true);
                    }}
                    className={`${btnPrimary} w-full`}
                  >
                    <FiTruck size={14} />
                    Send {fulfillment.type === 'PRE_ORDER' ? 'pre-order' : 'standard'} parcel
                  </button>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-slate-500">
                No courier API is active.{' '}
                {isAdmin ? (
                  <Link to="/dashboard/courier-settings" className="font-semibold text-blue-600 hover:underline">
                    Set up Steadfast or Pathao
                  </Link>
                ) : (
                  'Ask an admin to enable Steadfast or Pathao.'
                )}
              </p>
            ))}
        </div>
      ) : (
        <p className="text-slate-500">
          {orderClosed
            ? 'This order is closed.'
            : 'This order was dispatched without a courier API booking.'}
        </p>
      )}

      {cancelled.length > 0 && (
        <details className="text-[11px] text-slate-500">
          <summary className="cursor-pointer select-none">
            {cancelled.length} cancelled parcel{cancelled.length > 1 ? 's' : ''}
          </summary>
          <ul className="mt-1 space-y-0.5">
            {cancelled.map((s) => (
              <li key={s.id}>
                {s.label} · {s.consignmentId} · {fmtDateTime(s.createdAt)}
              </li>
            ))}
          </ul>
        </details>
      )}

      {showModal && (
        <SendToCourierModal
          row={row}
          fulfillment={selectedFulfillment}
          couriers={couriers}
          isAdmin={isAdmin}
          onClose={() => setShowModal(false)}
          onBooked={(result) => {
            setShowModal(false);
            applyResult(result);
          }}
        />
      )}
    </div>
  );
}
