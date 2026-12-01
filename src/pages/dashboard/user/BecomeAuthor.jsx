import { useState } from 'react';
import { FiFeather, FiSend } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useAuth } from '../../../features/auth/useAuth';
import {
  getAuthorApplications,
  saveAuthorApplications,
} from '../../../utils/userStorage';

const inputCls =
  'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-dark outline-none transition focus:border-primary sm:text-sm';

function BecomeAuthor() {
  const { currentUser } = useAuth();
  const existing = getAuthorApplications().find(
    application => application.userId === currentUser.id,
  );

  const [form, setForm] = useState({
    name: existing?.name ?? currentUser.name ?? '',
    email: existing?.email ?? currentUser.email ?? '',
    phone: existing?.phone ?? currentUser.phone ?? '',
    address: existing?.address ?? currentUser.address ?? '',
    writingSince: existing?.writingSince ?? '',
    genre: existing?.genre ?? '',
    identity: existing?.identity ?? '',
    sample: existing?.sample ?? '',
  });

  const update = (key, value) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const submit = event => {
    event.preventDefault();
    if (
      !form.name.trim() ||
      !form.email.trim() ||
      !form.phone.trim() ||
      !form.address.trim() ||
      !form.writingSince.trim() ||
      !form.sample.trim()
    ) {
      return toast.error('Please fill in all required fields.');
    }

    const applications = getAuthorApplications().filter(
      application => application.userId !== currentUser.id,
    );
    saveAuthorApplications([
      ...applications,
      {
        ...form,
        id: existing?.id ?? `author-application-${Date.now()}`,
        userId: currentUser.id,
        name: form.name.trim(),
        status: 'pending',
        feedback: '',
        submittedAt: new Date().toISOString(),
      },
    ]);
    toast.success('Author application submitted.');
  };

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

      {existing?.status === 'rejected' && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          Application rejected{existing.feedback ? `: ${existing.feedback}` : '.'}
        </p>
      )}
      {existing?.status === 'pending' && (
        <p className="rounded-lg border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-xs text-dark">
          Your application is currently under review.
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
              value={form.name}
              onChange={e => update('name', e.target.value)}
              placeholder="Your name"
              className={inputCls}
            />
          </label>

          <label className="block text-xs font-semibold text-dark">
            Email *
            <input
              type="email"
              value={form.email}
              onChange={e => update('email', e.target.value)}
              placeholder="you@example.com"
              className={inputCls}
            />
          </label>

          <label className="block text-xs font-semibold text-dark">
            Phone Number *
            <input
              type="tel"
              value={form.phone}
              onChange={e => update('phone', e.target.value)}
              placeholder="01XXXXXXXXX"
              className={inputCls}
            />
          </label>

          <label className="block text-xs font-semibold text-dark">
            Writing Since *
            <input
              type="text"
              value={form.writingSince}
              onChange={e => update('writingSince', e.target.value)}
              placeholder="e.g. 2020 or 4 years"
              className={inputCls}
            />
          </label>

          <label className="block text-xs font-semibold text-dark sm:col-span-2">
            Address *
            <input
              type="text"
              value={form.address}
              onChange={e => update('address', e.target.value)}
              placeholder="House, road, area, city"
              className={inputCls}
            />
          </label>

          <label className="block text-xs font-semibold text-dark">
            Primary Genre
            <input
              type="text"
              value={form.genre}
              onChange={e => update('genre', e.target.value)}
              placeholder="e.g. Novel, Poetry, Essay"
              className={inputCls}
            />
          </label>

          <label className="block text-xs font-semibold text-dark">
            Short Bio
            <input
              type="text"
              value={form.identity}
              onChange={e => update('identity', e.target.value)}
              placeholder="Brief background or past work"
              className={inputCls}
            />
          </label>
        </div>

        <label className="block text-xs font-semibold text-dark">
          Writing Sample *
          <textarea
            rows={4}
            value={form.sample}
            onChange={e => update('sample', e.target.value)}
            placeholder="Share a short writing sample or excerpt..."
            className={`${inputCls} resize-y leading-5`}
          />
        </label>

        <div className="flex justify-end border-t border-slate-100 pt-3">
          <button
            type="submit"
            disabled={existing?.status === 'pending'}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover disabled:opacity-50"
          >
            <FiSend size={13} /> Submit Application
          </button>
        </div>
      </form>
    </div>
  );
}

export default BecomeAuthor;
