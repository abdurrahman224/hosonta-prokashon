import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  FiAlertTriangle,
  FiCheck,
  FiCheckCircle,
  FiCopy,
  FiInfo,
  FiMail,
  FiRefreshCw,
  FiSend,
  FiXCircle,
} from 'react-icons/fi';
import PageHeader from '../../../components/dashboard/PageHeader';
import { mailApi } from '../../../features/dashboard/mail/mailApi';

const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500';
const btnBase =
  'inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50';
const btnOutline = `${btnBase} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const btnPrimary = `${btnBase} bg-primary text-dark hover:bg-primary-hover`;

/** Setup recipes: each is a set of backend environment variables. */
const GUIDES = [
  {
    key: 'gmail',
    label: 'Gmail (SMTP)',
    note: 'Free, about 500 emails a day. Good to start with.',
    steps: [
      'Turn on 2-Step Verification in your Google account.',
      'Google Account → Security → App passwords → create one for "Mail".',
      'Use the 16-character app password below (not your normal password).',
    ],
    env: `MAIL_FROM=Hosonta Prokashon <yourname@gmail.com>
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=yourname@gmail.com
SMTP_PASS=your-16-char-app-password`,
  },
  {
    key: 'resend',
    label: 'Resend (API)',
    note: 'Free 3,000 emails a month. Best delivery from your own domain.',
    steps: [
      'Sign up at resend.com and add your domain (Domains → Add).',
      'Add the DNS records it shows at your domain provider and wait for "Verified".',
      'API Keys → Create API key, then use an address on that domain as the sender.',
    ],
    env: `MAIL_FROM=Hosonta Prokashon <no-reply@yourdomain.com>
RESEND_API_KEY=re_xxxxxxxxxxxxxxxx`,
  },
  {
    key: 'brevo',
    label: 'Brevo (API)',
    note: 'Free 300 emails a day. A single sender address is enough to start.',
    steps: [
      'Sign up at brevo.com → Senders, domains & IPs → add and verify your sender email.',
      'SMTP & API → API keys → Generate a new API key.',
      'Use the verified sender as MAIL_FROM.',
    ],
    env: `MAIL_FROM=Hosonta Prokashon <you@yourdomain.com>
BREVO_API_KEY=xkeysib-xxxxxxxxxxxxxxxx`,
  },
  {
    key: 'smtp',
    label: 'Other SMTP',
    note: 'Zoho, Hostinger, cPanel mail, Amazon SES, SendGrid SMTP — any SMTP server.',
    steps: [
      'Find the SMTP host, port, username and password in your mail provider’s settings.',
      'Port 465 uses SSL; 587 uses STARTTLS (picked automatically from the port).',
      'For SendGrid’s API instead of SMTP, set SENDGRID_API_KEY.',
    ],
    env: `MAIL_FROM=Hosonta Prokashon <no-reply@yourdomain.com>
SMTP_HOST=smtp.zoho.com
SMTP_PORT=465
SMTP_USER=no-reply@yourdomain.com
SMTP_PASS=your-password`,
  },
];

const SENT_EMAILS = [
  ['Account verification', 'When a customer registers'],
  ['Password reset link', 'When someone uses “Forgot password”'],
  ['Order confirmation', 'When a customer places an order on the website'],
  ['Staff account details', 'When an admin creates a staff or employee account'],
  ['Author application result', 'When an application is approved or rejected'],
  ['Manuscript status', 'When a manuscript’s review status changes'],
  ['Contact message reply', 'When staff reply to a contact-form message'],
];

function CopyBlock({ text }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative">
      <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 pr-12 text-xs leading-relaxed text-slate-100">
        {text}
      </pre>
      <button
        type="button"
        onClick={() =>
          navigator.clipboard?.writeText(text).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          })
        }
        className="absolute right-2 top-2 rounded-md bg-slate-700 p-1.5 text-slate-200 hover:bg-slate-600"
        aria-label="Copy"
        title="Copy"
      >
        {copied ? <FiCheck size={13} /> : <FiCopy size={13} />}
      </button>
    </div>
  );
}

function Row({ label, value, mono }) {
  return (
    <div className="flex justify-between gap-3 border-b border-slate-100 py-2 text-sm last:border-0">
      <span className="text-slate-500">{label}</span>
      <span className={`text-right font-medium text-slate-900 ${mono ? 'font-mono text-xs' : ''}`}>
        {value || <span className="text-slate-400">—</span>}
      </span>
    </div>
  );
}

function StatusCard({ status, loading, onRefresh }) {
  const ok = status?.configured;
  const problems = status?.problems || [];
  const from = status?.from;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-11 w-11 items-center justify-center rounded-xl ${
              ok ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
            }`}
          >
            <FiMail size={20} />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">Email service</h2>
            {loading && !status ? (
              <p className="text-xs text-slate-400">Checking…</p>
            ) : ok ? (
              <p className="flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <FiCheckCircle /> Active — sending with {status.providerLabel}
              </p>
            ) : (
              <p className="flex items-center gap-1 text-xs font-semibold text-amber-700">
                <FiAlertTriangle /> Not sending — emails are only written to the server log
              </p>
            )}
          </div>
        </div>
        <button type="button" onClick={onRefresh} disabled={loading} className={`${btnOutline} px-2.5 py-1.5 text-xs`}>
          <FiRefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {problems.length > 0 && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
          <p className="mb-1 flex items-center gap-1 font-semibold">
            <FiXCircle /> Fix these settings on the server:
          </p>
          <ul className="list-disc space-y-0.5 pl-5">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      )}

      {status && (
        <div className="mt-4">
          <Row label="Provider" value={status.providerLabel} />
          <Row
            label="Sender (MAIL_FROM)"
            value={from ? (from.name ? `${from.name} <${from.email}>` : from.email) : null}
            mono
          />
          <Row label="Reply-to" value={status.replyTo} mono />
          {status.smtp && (
            <>
              <Row
                label="SMTP server"
                value={status.smtp.host ? `${status.smtp.host}:${status.smtp.port}` : null}
                mono
              />
              <Row label="SMTP security" value={status.smtp.secure ? 'SSL/TLS' : 'STARTTLS'} />
              <Row label="SMTP user" value={status.smtp.user} mono />
            </>
          )}
        </div>
      )}
    </section>
  );
}

function TestCard({ configured }) {
  const [to, setTo] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);

  const handleSend = async (e) => {
    e.preventDefault();
    setSending(true);
    setResult(null);
    try {
      const res = await mailApi.sendTest(to);
      const data = res?.data || {};
      setResult(data);
      if (data.delivered) toast.success('Test email sent.');
      else toast.error(data.message || 'Test email was not sent.');
    } catch (error) {
      toast.error(error.message || 'Could not send the test email.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-bold text-slate-900">Send a test email</h2>
      <p className="mt-0.5 text-xs text-slate-500">
        Confirms the settings work end to end. Leave the address blank to send it to yourself.
      </p>
      <form onSubmit={handleSend} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          placeholder="Your admin email"
          className={inputCls}
        />
        <button type="submit" disabled={sending} className={`${btnPrimary} shrink-0`}>
          <FiSend size={14} /> {sending ? 'Sending…' : 'Send test'}
        </button>
      </form>
      {!configured && (
        <p className="mt-2 text-[11px] text-slate-400">
          No provider is set up yet, so nothing will actually be sent.
        </p>
      )}
      {result && (
        <div
          className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
            result.delivered
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {result.delivered ? <FiCheckCircle className="mt-0.5 shrink-0" /> : <FiXCircle className="mt-0.5 shrink-0" />}
          <span>{result.message}</span>
        </div>
      )}
    </section>
  );
}

function SetupGuide() {
  const [tab, setTab] = useState(GUIDES[0].key);
  const guide = GUIDES.find((g) => g.key === tab) || GUIDES[0];
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-bold text-slate-900">How to set it up</h2>
      <p className="mt-0.5 text-xs text-slate-500">
        Pick any one provider. Email settings are server environment variables, so keys never
        reach the browser.
      </p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {GUIDES.map((g) => (
          <button
            key={g.key}
            type="button"
            onClick={() => setTab(g.key)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              g.key === tab ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        <p className="text-xs text-slate-600">{guide.note}</p>
        <ol className="list-decimal space-y-1 pl-5 text-xs text-slate-700">
          {guide.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <CopyBlock text={guide.env} />
      </div>

      <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
        <p className="mb-1 flex items-center gap-1 font-semibold">
          <FiInfo /> Where to put these values
        </p>
        <ul className="list-disc space-y-0.5 pl-5">
          <li>
            <b>Live site (Vercel):</b> backend project → Settings → Environment Variables → add
            each line → Redeploy.
          </li>
          <li>
            <b>Local:</b> add them to <code>book-backend/.env</code> and restart the backend.
          </li>
          <li>Then press Refresh above and send a test email.</li>
          <li>
            Sending from your own domain (Resend/Brevo with a verified domain) keeps emails out of
            spam best.
          </li>
        </ul>
      </div>
    </section>
  );
}

export default function EmailSettings() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    mailApi
      .getStatus()
      .then((res) => {
        if (active) setStatus(res?.data || null);
      })
      .catch((error) => {
        if (active) toast.error(error.message || 'Could not load email settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const refresh = () => {
    setLoading(true);
    setReloadKey((key) => key + 1);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Email Settings"
        description="Emails for sign-up, password reset, orders and staff accounts. Plug in any provider and test it here."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <StatusCard status={status} loading={loading} onRefresh={refresh} />
          <TestCard configured={Boolean(status?.configured)} />
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Emails the site sends</h2>
            <ul className="mt-3 divide-y divide-slate-100">
              {SENT_EMAILS.map(([name, when]) => (
                <li key={name} className="flex items-start gap-2 py-2 text-sm">
                  <FiMail className="mt-0.5 shrink-0 text-slate-400" />
                  <span>
                    <span className="font-medium text-slate-900">{name}</span>
                    <span className="block text-xs text-slate-500">{when}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-slate-400">
              Wording lives in <code>book-backend/src/core/mail/mail.templates.ts</code>.
            </p>
          </section>
        </div>
        <SetupGuide />
      </div>
    </div>
  );
}
