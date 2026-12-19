import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FiCheckCircle, FiEye, FiEyeOff, FiSave, FiShield, FiXCircle, FiZap } from 'react-icons/fi';
import { fraudApi } from '../../../features/dashboard/fraud/fraudApi';

const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-400';
const btnBase =
  'inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50';
const btnOutline = `${btnBase} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const btnPrimary = `${btnBase} bg-primary text-dark hover:bg-primary-hover`;

function Toggle({ checked, onChange, label, hint, disabled }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-slate-200 px-3 py-2.5">
      <span>
        <span className="block text-sm font-medium text-slate-800">{label}</span>
        {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-50 ${
          checked ? 'bg-emerald-500' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${
            checked ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </label>
  );
}

function fmtWhen(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Admin: FraudBD API key and options for the order fraud check. */
export default function FraudCheckSettingsCard() {
  const [settings, setSettings] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState({ isActive: true, sandbox: false, cacheHours: '24' });
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const apply = (next) => {
    setSettings(next);
    setForm({
      isActive: next.isActive,
      sandbox: next.sandbox,
      cacheHours: String(next.cacheHours ?? 24),
    });
  };

  useEffect(() => {
    let active = true;
    fraudApi
      .getSettings()
      .then((res) => active && res?.data && apply(res.data))
      .catch((err) => active && setLoadError(err.message || 'Could not load fraud check settings.'));
    return () => {
      active = false;
    };
  }, []);

  const cacheHours = Number(form.cacheHours);
  const cacheValid = Number.isInteger(cacheHours) && cacheHours >= 1 && cacheHours <= 720;
  const dirty =
    !!settings &&
    (apiKey.trim() !== '' ||
      form.isActive !== settings.isActive ||
      form.sandbox !== settings.sandbox ||
      cacheHours !== settings.cacheHours);

  const save = async () => {
    if (!cacheValid) {
      toast.error('Keep results for 1 to 720 hours.');
      return;
    }
    setSaving(true);
    try {
      const body = { isActive: form.isActive, sandbox: form.sandbox, cacheHours };
      if (apiKey.trim()) body.apiKey = apiKey.trim();
      const res = await fraudApi.updateSettings(body);
      apply(res.data);
      setApiKey('');
      toast.success('Fraud check settings saved');
    } catch (err) {
      toast.error(err.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const removeKey = async () => {
    if (!window.confirm('Remove the saved FraudBD API key?')) return;
    setSaving(true);
    try {
      const res = await fraudApi.updateSettings({ clearApiKey: true });
      apply(res.data);
      toast.success('API key removed');
    } catch (err) {
      toast.error(err.message || 'Could not remove the key');
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    try {
      const res = await fraudApi.testConnection();
      apply(res.data.settings);
      if (res.data.ok) toast.success(res.data.message || 'Connected to FraudBD');
      else toast.error(res.data.message || 'FraudBD connection failed');
    } catch (err) {
      toast.error(err.message || 'FraudBD connection failed');
    } finally {
      setTesting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
            <FiShield size={18} />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">Customer Fraud Check (FraudBD)</h2>
            <p className="text-xs text-slate-500">
              Shows each customer&apos;s delivered vs. cancelled parcels across Pathao, Steadfast,
              RedX and Paperfly in the order list.
            </p>
          </div>
        </div>
        {settings && (
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              settings.enabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 bg-slate-50 text-slate-500'
            }`}
          >
            {settings.enabled ? 'Active' : settings.hasApiKey ? 'Inactive' : 'Not configured'}
          </span>
        )}
      </div>

      {loadError ? (
        <p className="px-5 py-4 text-sm text-rose-600">{loadError}</p>
      ) : !settings ? (
        <div className="h-48 animate-pulse bg-slate-50" />
      ) : (
        <div className="grid gap-5 px-5 py-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div>
              <label htmlFor="fraudbd-key" className="mb-1 block text-sm font-medium text-slate-700">
                API key
              </label>
              <div className="relative">
                <input
                  key={settings.keyHint || 'no-key'}
                  id="fraudbd-key"
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={settings.hasApiKey ? 'Enter a new key to replace the saved one' : 'Paste your FraudBD API key'}
                  autoComplete="off"
                  className={`${inputCls} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  aria-label={showKey ? 'Hide value' : 'Show value'}
                >
                  {showKey ? <FiEyeOff size={15} /> : <FiEye size={15} />}
                </button>
              </div>
              {settings.hasApiKey && (
                <p className="mt-1 text-xs font-medium text-emerald-700">
                  Saved key {settings.keyHint}
                  {settings.keySource === 'env' ? ' (from the server FRAUDBD_API_KEY)' : ''} · leave blank to keep it.
                </p>
              )}
              <p className="mt-1 text-xs text-slate-500">
                fraudbd.com → Dashboard → API. The key is stored encrypted and never shown again.
                {settings.keySource === 'database' && (
                  <button
                    type="button"
                    onClick={removeKey}
                    disabled={saving}
                    className="ml-1 font-semibold text-rose-600 hover:underline"
                  >
                    Remove key
                  </button>
                )}
              </p>
            </div>

            <div>
              <label htmlFor="fraudbd-cache" className="mb-1 block text-sm font-medium text-slate-700">
                Reuse a result for (hours)
              </label>
              <input
                id="fraudbd-cache"
                type="number"
                min={1}
                max={720}
                value={form.cacheHours}
                onChange={(e) => setForm((f) => ({ ...f, cacheHours: e.target.value }))}
                className={inputCls}
              />
              <p className="mt-1 text-xs text-slate-500">
                Each new lookup uses your FraudBD quota. Within this time the saved result is shown;
                staff can still press “Check again”.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <Toggle
              label="Enable fraud check"
              hint="Staff can check customers from the order list."
              checked={form.isActive}
              onChange={(isActive) => setForm((f) => ({ ...f, isActive }))}
            />
            <Toggle
              label="Sandbox (test) mode"
              hint="Uses FraudBD's free test data instead of real courier history."
              checked={form.sandbox}
              onChange={(sandbox) => setForm((f) => ({ ...f, sandbox }))}
            />

            {settings.lastTestedAt && (
              <p
                className={`flex items-start gap-1.5 text-xs ${
                  settings.lastTestOk ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {settings.lastTestOk ? (
                  <FiCheckCircle size={13} className="mt-0.5 shrink-0" />
                ) : (
                  <FiXCircle size={13} className="mt-0.5 shrink-0" />
                )}
                <span>
                  {fmtWhen(settings.lastTestedAt)} · {settings.lastTestMessage}
                </span>
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={test}
                disabled={testing || saving || dirty || !settings.hasApiKey}
                title={
                  dirty
                    ? 'Save first'
                    : settings.sandbox
                      ? 'Free sandbox connection check'
                      : 'Uses one lookup from your FraudBD quota'
                }
                className={btnOutline}
              >
                <FiZap size={14} /> {testing ? 'Testing…' : 'Test connection'}
              </button>
              <button
                type="button"
                onClick={save}
                disabled={saving || !dirty}
                className={btnPrimary}
              >
                <FiSave size={14} /> {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
