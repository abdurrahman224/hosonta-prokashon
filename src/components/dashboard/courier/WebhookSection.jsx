import { useState } from 'react';
import toast from 'react-hot-toast';
import {
  FiAlertTriangle,
  FiCheck,
  FiCopy,
  FiKey,
  FiRadio,
  FiSlash,
} from 'react-icons/fi';
import { courierApi } from '../../../features/dashboard/courier/courierApi';

const STEPS = {
  STEADFAST: [
    'Steadfast merchant panel → API → Webhook.',
    'Paste the Callback URL below.',
    'Paste the secret as the Auth Token (sent as "Bearer <token>").',
  ],
  PATHAO: [
    'Pathao merchant panel → Developers API → Webhook.',
    'Paste the Callback URL below.',
    'Paste the secret as the Webhook Secret, then click Verify/Save there.',
  ],
};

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

function CopyField({ label, value, highlight }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="text-xs">
      <p className="mb-1 font-semibold text-slate-600">{label}</p>
      <div
        className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${
          highlight ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'
        }`}
      >
        <code className="min-w-0 flex-1 break-all font-mono text-[11px] text-slate-800">
          {value}
        </code>
        <button
          type="button"
          onClick={() =>
            navigator.clipboard?.writeText(value).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            })
          }
          className="shrink-0 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          aria-label={`Copy ${label}`}
        >
          {copied ? <FiCheck className="text-emerald-600" /> : <FiCopy />}
        </button>
      </div>
    </div>
  );
}

/** Webhook setup for one courier: callback URL + shared secret. */
export default function WebhookSection({ integration, onChanged }) {
  const webhook = integration.webhook || {};
  const [freshSecret, setFreshSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDisable, setConfirmDisable] = useState(false);

  const rotate = async () => {
    setBusy(true);
    try {
      const res = await courierApi.rotateWebhookSecret(integration.provider);
      setFreshSecret(res?.data?.secret || '');
      if (res?.data?.integration) onChanged(res.data.integration);
      toast.success('New webhook secret created. Copy it now.');
    } catch (error) {
      toast.error(error.message || 'Could not create a webhook secret.');
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    try {
      const res = await courierApi.disableWebhook(integration.provider);
      setFreshSecret('');
      setConfirmDisable(false);
      onChanged(res?.data);
      toast.success('Webhook disabled.');
    } catch (error) {
      toast.error(error.message || 'Could not disable the webhook.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <FiRadio size={13} /> Live status updates (webhook)
          </p>
          <p className="text-[11px] text-slate-500">
            {webhook.enabled
              ? webhook.lastReceivedAt
                ? `Last update received ${fmtDateTime(webhook.lastReceivedAt)}`
                : 'Waiting for the first update from the courier.'
              : 'Off — statuses update only when someone clicks Refresh / Sync.'}
          </p>
        </div>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
            webhook.enabled
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-slate-200 bg-slate-50 text-slate-500'
          }`}
        >
          {webhook.enabled ? `On · ${webhook.hint || ''}` : 'Off'}
        </span>
      </div>

      {webhook.url && <CopyField label="Callback URL" value={webhook.url} />}

      {freshSecret && (
        <div className="space-y-2">
          <CopyField label="Webhook secret (shown only once)" value={freshSecret} highlight />
          <ol className="list-decimal space-y-0.5 pl-4 text-[11px] text-slate-600">
            {(STEPS[integration.provider] || []).map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      )}

      {webhook.url && /localhost|127\.0\.0\.1/.test(webhook.url) && (
        <p className="flex items-start gap-1.5 text-[11px] text-amber-700">
          <FiAlertTriangle className="mt-0.5 shrink-0" size={12} />
          This is a local address. Couriers can only reach the live backend URL.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {webhook.enabled &&
          (confirmDisable ? (
            <span className="flex items-center gap-1.5 text-[11px] text-rose-700">
              Turn off live updates?
              <button
                type="button"
                disabled={busy}
                onClick={disable}
                className="rounded bg-rose-600 px-2 py-1 font-semibold text-white hover:bg-rose-700"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setConfirmDisable(false)}
                className="rounded px-1.5 py-1 text-slate-500 hover:bg-slate-100"
              >
                No
              </button>
            </span>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmDisable(true)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-rose-600"
            >
              <FiSlash size={12} /> Disable
            </button>
          ))}
        <button
          type="button"
          disabled={busy}
          onClick={rotate}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          title={webhook.enabled ? 'The old secret stops working immediately' : undefined}
        >
          <FiKey size={12} />
          {webhook.enabled ? 'Create new secret' : 'Turn on webhook'}
        </button>
      </div>
    </div>
  );
}
