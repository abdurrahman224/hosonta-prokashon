import { useRef, useState } from 'react';
import { FiCamera, FiLock, FiTrash2, FiUser } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useAuth } from '../../../features/auth/useAuth';
import { compressChatImage } from '../../../utils/liveChatStorage';

const inputCls =
  'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-dark outline-none transition focus:border-primary sm:text-sm';

function Profile() {
  const { currentUser, updateProfile, changePassword } = useAuth();
  const [form, setForm] = useState({
    name: currentUser.name || '',
    phone: currentUser.phone ?? '',
    avatar: currentUser.avatar || '',
  });
  const [passwords, setPasswords] = useState({ current: '', next: '' });
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const handlePhotoUpload = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const result = await compressChatImage(file, {
        maxWidth: 400,
        maxHeight: 400,
        quality: 0.82,
      });
      setForm(prev => ({ ...prev, avatar: result.url }));
    } catch (err) {
      toast.error(err?.message || 'Failed to upload photo.');
    } finally {
      setUploading(false);
    }
  };

  const saveProfile = event => {
    event.preventDefault();
    if (!form.name.trim()) {
      toast.error('Name is required.');
      return;
    }
    const result = updateProfile({
      ...form,
      name: form.name.trim(),
      phone: form.phone.trim(),
    });
    if (result.success) toast.success('Profile updated.');
    else toast.error(result.message);
  };

  const savePassword = event => {
    event.preventDefault();
    if (passwords.next.length < 6) {
      toast.error('New password must be at least 6 characters.');
      return;
    }
    const result = changePassword(passwords.current, passwords.next);
    if (result.success) {
      toast.success('Password updated.');
      setPasswords({ current: '', next: '' });
    } else {
      toast.error(result.message);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-lg font-bold text-dark sm:text-xl">
          My Profile
        </h1>
        <p className="mt-0.5 text-xs text-dark-muted">
          Manage your photo, contact info, and password.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Personal Info with Photo Upload */}
        <form
          onSubmit={saveProfile}
          className="rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5"
        >
          <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <FiUser className="text-dark-muted" size={15} />
            <h2 className="font-heading text-sm font-bold text-dark sm:text-base">
              Personal Info
            </h2>
          </div>

          {/* Photo Upload */}
          <div className="mb-4 flex items-center gap-3.5">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-slate-100">
              {form.avatar ? (
                <img
                  src={form.avatar}
                  alt={form.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-lg font-bold text-slate-500">
                  {form.name?.[0]?.toUpperCase() || 'U'}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="sr-only"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-dark transition hover:bg-slate-50 disabled:opacity-60"
              >
                <FiCamera size={13} />
                {uploading ? 'Uploading...' : 'Upload Photo'}
              </button>
              {form.avatar && (
                <button
                  type="button"
                  onClick={() => setForm(prev => ({ ...prev, avatar: '' }))}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  <FiTrash2 size={12} /> Remove
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-dark">
              Full Name
              <input
                type="text"
                value={form.name}
                onChange={event =>
                  setForm({ ...form, name: event.target.value })
                }
                className={inputCls}
              />
            </label>

            <label className="block text-xs font-semibold text-dark">
              Phone Number
              <input
                type="tel"
                value={form.phone}
                onChange={event =>
                  setForm({ ...form, phone: event.target.value })
                }
                placeholder="01XXXXXXXXX"
                className={inputCls}
              />
            </label>

            <label className="block text-xs font-semibold text-dark">
              Email
              <input
                type="email"
                value={currentUser.email || ''}
                disabled
                className={`${inputCls} bg-slate-50 text-dark-muted`}
              />
            </label>
          </div>

          <button
            type="submit"
            className="mt-4 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
          >
            Save Changes
          </button>
        </form>

        {/* Password Change */}
        <form
          onSubmit={savePassword}
          className="rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5"
        >
          <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <FiLock className="text-dark-muted" size={15} />
            <h2 className="font-heading text-sm font-bold text-dark sm:text-base">
              Change Password
            </h2>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-dark">
              Current Password
              <input
                type="password"
                value={passwords.current}
                onChange={event =>
                  setPasswords({ ...passwords, current: event.target.value })
                }
                className={inputCls}
              />
            </label>

            <label className="block text-xs font-semibold text-dark">
              New Password
              <input
                type="password"
                value={passwords.next}
                onChange={event =>
                  setPasswords({ ...passwords, next: event.target.value })
                }
                placeholder="Minimum 6 characters"
                className={inputCls}
              />
            </label>
          </div>

          <button
            type="submit"
            className="mt-4 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
          >
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}

export default Profile;
