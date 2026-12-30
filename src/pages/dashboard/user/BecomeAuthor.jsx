import { useCallback, useEffect, useRef, useState } from 'react';
import { FiCheckCircle, FiFeather, FiRefreshCw, FiSend } from 'react-icons/fi';
import toast from 'react-hot-toast';
import Skeleton from '../../../components/common/Skeleton';
import { useAuth } from '../../../features/auth/useAuth';
import { userApi } from '../../../features/dashboard/user/userApi';

const inputCls =
  'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-dark outline-none transition focus:border-primary sm:text-sm';

function getAuthorApplicationError(err) {
  const message = String(err?.message || '').trim();
  const status = Number(err?.status);

  if (status === 400) {
    return message || 'Required field বা sample ভুল।';
  }
  if (status === 409) {
    return message || 'Application already submitted.';
  }
  if (status === 403) {
    return message || 'Permission নেই।';
  }
  if (status === 401) {
    return message || 'আবার লগইন করুন।';
  }
  if (status >= 500) {
    return 'Server সমস্যা। পরে চেষ্টা করুন।';
  }
  if (!message || /failed to fetch|networkerror|load failed/i.test(message)) {
    return 'Network/API connection error.';
  }
  return message;
}

function BecomeAuthor() {
  const { currentUser } = useAuth();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  const [form, setForm] = useState({
    fullName: currentUser?.name ?? '',
    email: currentUser?.email ?? '',
    phone: currentUser?.phone ?? '',
    address: currentUser?.address ?? '',
    writingSince: '',
    primaryGenre: '',
    shortBio: '',
    writingSample: '',
  });

  const loadApplication = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await userApi.getMyAuthorApplication();
      const existing = response?.data || null;
      setApplication(existing);
      if (existing) {
        setForm({
          fullName: existing.fullName || existing.name || currentUser?.name || '',
          email: existing.email || currentUser?.email || '',
          phone: existing.phone || currentUser?.phone || '',
          address: existing.address || currentUser?.address || '',
          writingSince: existing.writingSince || '',
          primaryGenre: existing.primaryGenre || existing.genre || '',
          shortBio: existing.shortBio || existing.identity || '',
          writingSample: existing.writingSample || existing.sample || '',
        });
      }
    } catch (err) {
      const message = getAuthorApplicationError(err);
      setLoadError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadApplication();
  }, [loadApplication]);

  const update = (key, value) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const statusUpper = String(application?.status || '').toUpperCase();
  const isPending = statusUpper === 'PENDING';
  const isApproved = statusUpper === 'APPROVED';
  const isRejected = statusUpper === 'REJECTED';

  const submit = async event => {
    event.preventDefault();
    if (isPending || isApproved || submitting || submitLockRef.current) return;

    if (
      !form.fullName.trim() ||
      !form.email.trim() ||
      !form.phone.trim() ||
      !form.address.trim() ||
      !form.writingSince.trim() ||
      !form.writingSample.trim()
    ) {
      toast.error('Required fields দিন।');
      return;
    }

    if (form.writingSample.trim().length < 20) {
      toast.error('Sample কমপক্ষে ২০ অক্ষর।');
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const response = await userApi.submitAuthorApplication(form);
      const created = response?.data?.data || response?.data || response || {
        ...form,
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      };
      setApplication(created);
      toast.success('Author application submitted.');
    } catch (err) {
      toast.error(getAuthorApplicationError(err));
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl space-y-4">
        <Skeleton className="h-12 w-56 rounded-xl" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-2xl rounded-xl border border-dashed border-rose-200 bg-white px-4 py-10 text-center">
        <p className="text-sm font-semibold text-rose-700">{loadError}</p>
        <button
          type="button"
          onClick={loadApplication}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-dark transition hover:bg-primary-hover"
        >
          <FiRefreshCw size={14} /> আবার চেষ্টা করুন
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h1 className="font-heading text-lg font-bold text-dark sm:text-xl">
          Become an Author
        </h1>
        <p className="mt-0.5 text-xs text-dark-muted">
          Submit your details and a writing sample to apply.
        </p>
      </div>

      {isRejected && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          Application rejected
          {application?.reviewNote || application?.feedback
            ? `: ${application.reviewNote || application.feedback}`
            : '.'}
        </p>
      )}
      {isPending && (
        <p className="rounded-lg border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-xs text-dark">
          Your application is currently under review.
        </p>
      )}
      {isApproved && (
        <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
          <FiCheckCircle size={14} className="shrink-0" />
          <span>
            Your author application has been approved!
            {application?.reviewNote ? ` (${application.reviewNote})` : ''}
          </span>
        </p>
      )}

      <form
        onSubmit={submit}
        className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5"
      >
        <div className="mb-1 flex items-center gap-2 border-b border-slate-100 pb-2.5">
          <FiFeather className="text-dark-muted" size={15} />
          <h2 className="font-heading text-sm font-bold text-dark">
            Author Application Form
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-dark">
            Full Name *
            <input
              type="text"
              required
              value={form.fullName}
              onChange={e => update('fullName', e.target.value)}
              placeholder="Your name"
              disabled={isPending || isApproved}
              className={inputCls}
            />
          </label>

          <label className="block text-xs font-semibold text-dark">
            Email *
            <input
              type="email"
              required
              value={form.email}
              onChange={e => update('email', e.target.value)}
              placeholder="you@example.com"
              disabled={isPending || isApproved}
              className={inputCls}
            />
          </label>

          <label className="block text-xs font-semibold text-dark">
            Phone Number *
            <input
              type="tel"
              required
              value={form.phone}
              onChange={e => update('phone', e.target.value)}
              placeholder="01XXXXXXXXX"
              disabled={isPending || isApproved}
              className={inputCls}
            />
          </label>

          <label className="block text-xs font-semibold text-dark">
            Writing Since *
            <input
              type="text"
              required
              value={form.writingSince}
              onChange={e => update('writingSince', e.target.value)}
              placeholder="e.g. 2020 or 4 years"
              disabled={isPending || isApproved}
              className={inputCls}
            />
          </label>

          <label className="block text-xs font-semibold text-dark sm:col-span-2">
            Address *
            <input
              type="text"
              required
              value={form.address}
              onChange={e => update('address', e.target.value)}
              placeholder="House, road, area, city"
              disabled={isPending || isApproved}
              className={inputCls}
            />
          </label>

          <label className="block text-xs font-semibold text-dark">
            Primary Genre
            <input
              type="text"
              value={form.primaryGenre}
              onChange={e => update('primaryGenre', e.target.value)}
              placeholder="e.g. Novel, Poetry, Essay"
              disabled={isPending || isApproved}
              className={inputCls}
            />
          </label>

          <label className="block text-xs font-semibold text-dark">
            Short Bio
            <input
              type="text"
              value={form.shortBio}
              onChange={e => update('shortBio', e.target.value)}
              placeholder="Brief background or past work"
              disabled={isPending || isApproved}
              className={inputCls}
            />
          </label>
        </div>

        <label className="block text-xs font-semibold text-dark">
          Writing Sample *
          <textarea
            rows={4}
            required
            value={form.writingSample}
            onChange={e => update('writingSample', e.target.value)}
            placeholder="Share a short writing sample (minimum 20 characters)..."
            disabled={isPending || isApproved}
            className={`${inputCls} resize-y leading-5`}
          />
        </label>

        <div className="flex justify-end border-t border-slate-100 pt-3">
          <button
            type="submit"
            disabled={isPending || isApproved || submitting}
            aria-busy={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover disabled:opacity-50"
          >
            <FiSend size={13} />{' '}
            {submitting ? 'Submitting...' : 'Submit Application'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default BecomeAuthor;
