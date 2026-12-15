import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiEye,
  FiEyeOff,
  FiLock,
  FiRefreshCw,
  FiSave,
  FiTruck,
  FiXCircle,
  FiZap,
} from 'react-icons/fi';
import PageHeader from '../../../components/dashboard/PageHeader';
import WebhookSection from '../../../components/dashboard/courier/WebhookSection';
import FraudCheckSettingsCard from '../../../components/dashboard/fraud/FraudCheckSettingsCard';
import {
  COURIER_PROVIDERS,
  courierApi,
} from '../../../features/dashboard/courier/courierApi';

const ACCENTS = {
  emerald: {
    badge: 'bg-emerald-600 text-white',
    ring: 'ring-emerald-200',
    soft: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  rose: {
    badge: 'bg-rose-600 text-white',
    ring: 'ring-rose-200',
    soft: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-400';
const btnBase =
  'inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50';
const btnOutline = `${btnBase} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const btnPrimary = `${btnBase} bg-primary text-dark hover:bg-primary-hover`;

/** Steadfast has no price API: admins enter their contract rates here. */
const RATE_FIELDS = [
  { key: 'insideDhaka', label: 'Inside Dhaka (৳)', placeholder: 'e.g. 60', max: 100000 },
  { key: 'subDhaka', label: 'Dhaka suburbs (৳)', placeholder: 'Blank = outside rate', max: 100000 },
  { key: 'outsideDhaka', label: 'Outside Dhaka (৳)', placeholder: 'e.g. 110', max: 100000 },
  { key: 'baseWeight', label: 'Base rate covers (kg)', placeholder: '1', min: 0.1, max: 10 },
  { key: 'extraPerKg', label: 'Each extra kg (৳)', placeholder: 'e.g. 20', max: 100000 },
  { key: 'codPercent', label: 'COD charge (%)', placeholder: 'e.g. 1', max: 10 },
];

const ratesFrom = (saved) =>
  Object.fromEntries(
    RATE_FIELDS.map(({ key }) => [key, saved?.[key] != null ? String(saved[key]) : '']),
  );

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

function Switch({ checked, disabled, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? 'bg-emerald-500' : 'bg-slate-300'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${
          checked ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

function StatusPill({ integration }) {
  if (!integration.configured) {
    return (
      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-500">
        Not configured
      </span>
    );
  }
  return integration.isActive ? (
    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
      Active
    </span>
  ) : (
    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
      Inactive
    </span>
  );
}

function SecretInput({ value, onChange, placeholder, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={`${inputCls} pr-10`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
        aria-label={visible ? 'Hide value' : 'Show value'}
      >
        {visible ? <FiEyeOff size={15} /> : <FiEye size={15} />}
      </button>
    </div>
  );
}

function CourierCard({ integration, onChanged }) {
  const meta = COURIER_PROVIDERS[integration.provider];
  const accent = ACCENTS[meta.accent];
  const isPathao = integration.provider === 'PATHAO';

  const [form, setForm] = useState({});
  const [sandbox, setSandbox] = useState(integration.sandbox);
  const [settings, setSettings] = useState({
    storeId: integration.settings?.storeId ?? '',
    deliveryType: integration.settings?.deliveryType ?? 48,
    itemType: integration.settings?.itemType ?? 2,
    itemWeight: integration.settings?.itemWeight ?? 0.5,
  });
  const [rates, setRates] = useState(() => ratesFrom(integration.settings?.rates));
  const [stores, setStores] = useState([]);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [toggling, setToggling] = useState(false);

  // Pathao stores are only readable while the integration is active.
  useEffect(() => {
    if (!isPathao || !integration.isActive) return undefined;
    let active = true;
    courierApi
      .getPathaoStores()
      .then((res) => {
        if (active && Array.isArray(res?.data)) setStores(res.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isPathao, integration.isActive]);

  const savedRates = ratesFrom(integration.settings?.rates);
  const ratesDirty =
    !isPathao && RATE_FIELDS.some(({ key }) => rates[key].trim() !== savedRates[key]);

  const dirty =
    ratesDirty ||
    Object.values(form).some((v) => String(v || '').trim() !== '') ||
    sandbox !== integration.sandbox ||
    (isPathao &&
      (String(settings.storeId || '') !== String(integration.settings?.storeId ?? '') ||
        Number(settings.deliveryType) !== Number(integration.settings?.deliveryType ?? 48) ||
        Number(settings.itemType) !== Number(integration.settings?.itemType ?? 2) ||
        Number(settings.itemWeight) !== Number(integration.settings?.itemWeight ?? 0.5)));

  const handleSave = async (e) => {
    e.preventDefault();
    const weight = Number(settings.itemWeight);
    if (isPathao && (!Number.isFinite(weight) || weight < 0.5 || weight > 10)) {
      toast.error('Default weight must be between 0.5 and 10 kg.');
      return;
    }
    let rateBody = null;
    if (!isPathao && ratesDirty) {
      rateBody = {};
      for (const field of RATE_FIELDS) {
        const raw = rates[field.key].trim();
        if (raw === '') {
          rateBody[field.key] = null;
          continue;
        }
        const value = Number(raw);
        if (!Number.isFinite(value) || value < (field.min ?? 0) || value > field.max) {
          toast.error(`${field.label} must be between ${field.min ?? 0} and ${field.max}.`);
          return;
        }
        rateBody[field.key] = Math.round(value * 100) / 100;
      }
    }
    setSaving(true);
    try {
      const res = await courierApi.saveIntegration(integration.provider, {
        credentials: form,
        ...(rateBody ? { settings: { rates: rateBody } } : {}),
        ...(isPathao
          ? {
              sandbox,
              settings: {
                storeId: settings.storeId ? Number(settings.storeId) : null,
                deliveryType: Number(settings.deliveryType),
                itemType: Number(settings.itemType),
                itemWeight: weight,
              },
            }
          : {}),
      });
      setForm({});
      if (!isPathao) setRates(ratesFrom(res?.data?.settings?.rates));
      onChanged(res?.data);
      toast.success(`${meta.label} settings saved.`);
    } catch (error) {
      toast.error(error.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await courierApi.testIntegration(integration.provider);
      const result = res?.data || {};
      if (result.integration) onChanged(result.integration);
      if (Array.isArray(result.details?.stores)) {
        setStores(result.details.stores);
        if (!settings.storeId) {
          const preferred =
            result.details.stores.find((s) => s.isDefault) || result.details.stores[0];
          if (preferred) setSettings((s) => ({ ...s, storeId: preferred.id }));
        }
      }
      if (result.ok) toast.success(result.message);
      else toast.error(result.message || 'Connection failed.');
    } catch (error) {
      toast.error(error.message || 'Connection test failed.');
    } finally {
      setTesting(false);
    }
  };

  const handleToggle = async (next) => {
    setToggling(true);
    try {
      const res = await courierApi.setIntegrationStatus(integration.provider, next);
      onChanged(res?.data);
      toast.success(`${meta.label} ${next ? 'activated' : 'deactivated'}.`);
    } catch (error) {
      toast.error(error.message || 'Could not change status.');
    } finally {
      setToggling(false);
    }
  };

  return (
    <section
      className={`flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm ${
        integration.isActive ? `ring-2 ${accent.ring}` : ''
      }`}
    >
      <header className="flex items-start gap-3 border-b border-slate-100 p-5">
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-bold ${accent.badge}`}
        >
          {meta.label.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">{meta.label}</h2>
            <StatusPill integration={integration} />
            {isPathao && integration.sandbox && (
              <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-700">
                Sandbox
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">{meta.tagline}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Switch
            checked={integration.isActive}
            disabled={toggling || (!integration.configured && !integration.isActive)}
            onChange={handleToggle}
            label={`${meta.label} active`}
          />
          <span className="text-[11px] text-slate-400">
            {integration.isActive ? 'On' : 'Off'}
          </span>
        </div>
      </header>

      <form onSubmit={handleSave} className="flex flex-1 flex-col gap-4 p-5">
        {integration.lastTestedAt && (
          <div
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
              integration.lastTestOk
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {integration.lastTestOk ? (
              <FiCheckCircle className="mt-0.5 shrink-0" />
            ) : (
              <FiXCircle className="mt-0.5 shrink-0" />
            )}
            <span className="flex-1">{integration.lastTestMessage}</span>
            <span className="shrink-0 text-[11px] opacity-70">
              {fmtDateTime(integration.lastTestedAt)}
            </span>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {integration.credentials.map((field) => {
            const fieldMeta = meta.fields[field.key] || { label: field.key };
            const placeholder = field.isSet
              ? `Saved ${field.hint} — leave blank to keep`
              : fieldMeta.placeholder;
            return (
              <label key={field.key} className="block text-xs">
                <span className="mb-1 flex items-center gap-1 font-semibold text-slate-600">
                  {field.secret && <FiLock size={11} />}
                  {fieldMeta.label}
                  {field.isSet && (
                    <FiCheckCircle size={11} className="text-emerald-500" />
                  )}
                </span>
                {field.secret ? (
                  <SecretInput
                    value={form[field.key] || ''}
                    onChange={(v) => setForm((f) => ({ ...f, [field.key]: v }))}
                    placeholder={placeholder}
                    autoComplete="new-password"
                  />
                ) : (
                  <input
                    type="text"
                    value={form[field.key] || ''}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, [field.key]: e.target.value }))
                    }
                    placeholder={placeholder}
                    autoComplete="off"
                    className={inputCls}
                  />
                )}
              </label>
            );
          })}
        </div>

        {isPathao && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-700">Sandbox mode</p>
                <p className="text-[11px] text-slate-500">
                  Use Pathao&apos;s test server. Turn off for real parcels.
                </p>
              </div>
              <Switch checked={sandbox} onChange={setSandbox} label="Pathao sandbox" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs sm:col-span-2">
                <span className="mb-1 block font-semibold text-slate-600">
                  Default pickup store
                </span>
                {stores.length ? (
                  <select
                    value={settings.storeId}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, storeId: e.target.value }))
                    }
                    className={inputCls}
                  >
                    <option value="">Choose a store</option>
                    {stores.map((store) => (
                      <option key={store.id} value={store.id}>
                        {store.name}
                        {store.isDefault ? ' (default)' : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    min="1"
                    value={settings.storeId}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, storeId: e.target.value }))
                    }
                    placeholder="Store ID (run Test Connection to pick from a list)"
                    className={inputCls}
                  />
                )}
              </label>
              <label className="block text-xs">
                <span className="mb-1 block font-semibold text-slate-600">Delivery type</span>
                <select
                  value={settings.deliveryType}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, deliveryType: e.target.value }))
                  }
                  className={inputCls}
                >
                  <option value={48}>Normal delivery</option>
                  <option value={12}>On-demand delivery</option>
                </select>
              </label>
              <label className="block text-xs">
                <span className="mb-1 block font-semibold text-slate-600">Item type</span>
                <select
                  value={settings.itemType}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, itemType: e.target.value }))
                  }
                  className={inputCls}
                >
                  <option value={2}>Parcel</option>
                  <option value={1}>Document</option>
                </select>
              </label>
              <label className="block text-xs">
                <span className="mb-1 block font-semibold text-slate-600">
                  Default weight (kg)
                </span>
                <input
                  type="number"
                  min="0.5"
                  max="10"
                  step="0.1"
                  value={settings.itemWeight}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, itemWeight: e.target.value }))
                  }
                  className={inputCls}
                />
              </label>
            </div>
          </div>
        )}

        {!isPathao && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <p className="text-xs font-semibold text-slate-700">Delivery charge rates</p>
              <p className="text-[11px] text-slate-500">
                Steadfast has no price API. Enter the rates from your Steadfast contract so staff see
                the charge before booking. Leave blank to hide the estimate.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {RATE_FIELDS.map((field) => (
                <label key={field.key} className="block text-xs">
                  <span className="mb-1 block font-semibold text-slate-600">{field.label}</span>
                  <input
                    type="number"
                    min={field.min ?? 0}
                    max={field.max}
                    step="any"
                    value={rates[field.key]}
                    onChange={(e) => setRates((r) => ({ ...r, [field.key]: e.target.value }))}
                    placeholder={field.placeholder}
                    className={inputCls}
                  />
                </label>
              ))}
            </div>
            <p className="text-[11px] text-slate-400">
              Charge = zone rate + (extra kg × extra rate) + COD %. Pathao&apos;s charge comes
              directly from its price API.
            </p>
          </div>
        )}

        <WebhookSection integration={integration} onChanged={onChanged} />

        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
          <FiAlertTriangle className="mt-0.5 shrink-0" size={12} />
          {meta.help} Keys are stored encrypted and are never shown again.
        </p>

        <div className="mt-auto flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={handleTest}
            disabled={testing || saving || !integration.configured || dirty}
            title={dirty ? 'Save your changes first' : undefined}
            className={btnOutline}
          >
            <FiZap size={14} className={testing ? 'animate-pulse' : ''} />
            {testing ? 'Testing…' : 'Test connection'}
          </button>
          <button type="submit" disabled={saving || !dirty} className={btnPrimary}>
            <FiSave size={14} /> {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </section>
  );
}

export default function CourierSettings() {
  const [integrations, setIntegrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    courierApi
      .listIntegrations()
      .then((res) => {
        if (!active) return;
        setIntegrations(Array.isArray(res?.data) ? res.data : []);
        setError('');
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load courier settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const load = () => {
    setLoading(true);
    setReloadKey((key) => key + 1);
  };

  const handleChanged = useCallback((next) => {
    if (!next?.provider) return;
    setIntegrations((list) =>
      list.map((item) =>
        item.provider === next.provider
          ? {
              ...next,
              // Only some responses carry the callback URL; keep the known one.
              webhook: {
                ...next.webhook,
                url: next.webhook?.url || item.webhook?.url,
              },
            }
          : item,
      ),
    );
  }, []);

  const activeCount = useMemo(
    () => integrations.filter((item) => item.isActive).length,
    [integrations],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Courier Integration"
        description="Connect Steadfast and Pathao so staff can send parcels straight from the order screen."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { icon: FiLock, title: '1. Add API keys', text: 'Paste the keys from each courier panel and save.' },
          { icon: FiZap, title: '2. Test & activate', text: 'Test the connection, then switch the courier on.' },
          { icon: FiTruck, title: '3. Send parcels', text: 'Open an order → “Send to Courier”. Status syncs back.' },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/20 text-dark">
              <Icon size={16} />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-800">{title}</p>
              <p className="text-xs text-slate-500">{text}</p>
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={load} className={btnOutline}>
            <FiRefreshCw size={14} /> Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
          ))}
        </div>
      ) : (
        <>
          {!error && (
            <p className="text-xs text-slate-500">
              {activeCount
                ? `${activeCount} courier${activeCount > 1 ? 's' : ''} active.`
                : 'No courier is active yet. Orders can still use manual courier entry.'}
            </p>
          )}
          <div className="grid gap-5 lg:grid-cols-2">
            {integrations.map((integration) => (
              <CourierCard
                key={integration.provider}
                integration={integration}
                onChanged={handleChanged}
              />
            ))}
          </div>
        </>
      )}

      <FraudCheckSettingsCard />
    </div>
  );
}
