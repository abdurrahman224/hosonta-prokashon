import { useEffect, useRef, useState } from 'react';
import { FiCamera, FiLock, FiTrash2, FiUser } from 'react-icons/fi';
import toast from 'react-hot-toast';
import Skeleton from '../../../components/common/Skeleton';
import { useAuth } from '../../../features/auth/useAuth';
import { userApi } from '../../../features/dashboard/user/userApi';
import {
  getUploadedFileUrl,
  uploadsApi,
} from '../../../features/uploads/uploadsApi';
import { isStrongBackendPassword, PASSWORD_RULE_MESSAGE } from '../../auth/authValidation';

const inputCls =
  'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-dark outline-none transition focus:border-primary sm:text-sm';

function extractRealAvatar(user) {
  if (!user) return '';
  if (user.avatarUrl) return String(user.avatarUrl);
  if (user.avatar && !String(user.avatar).startsWith('data:image/svg+xml')) {
    return String(user.avatar);
  }
  return '';
}

function Profile() {
  const { currentUser, syncCurrentUser } = useAuth();
  const [form, setForm] = useState({
    name: currentUser?.name || '',
    phone: currentUser?.phone ?? '',
    avatarUrl: extractRealAvatar(currentUser),
    language: currentUser?.language || 'bn',
  });
  const [hasServerAvatar, setHasServerAvatar] = useState(() =>
    Boolean(extractRealAvatar(currentUser)),
  );
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [passwords, setPasswords] = useState({ current: '', next: '' });
  const [savingPassword, setSavingPassword] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoadingProfile(true);
    userApi
      .getMyProfile()
      .then(res => {
        if (!active) return;
        const user = res?.data;
        if (user) {
          const avatar = extractRealAvatar(user);
          setForm({
            name: user.name || '',
            phone: user.phone ?? '',
            avatarUrl: avatar,
            language: user.language || 'bn',
          });
          setHasServerAvatar(Boolean(user.avatarUrl));
          syncCurrentUser(user);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingProfile(false);
      });
    return () => {
      active = false;
    };
  }, [syncCurrentUser]);

  const handlePhotoUpload = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const response = await uploadsApi.uploadImage(file);
      setForm(prev => ({ ...prev, avatarUrl: getUploadedFileUrl(response) }));
    } catch (err) {
      toast.error(err?.message || 'Failed to upload photo.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!hasServerAvatar) {
      setForm(prev => ({ ...prev, avatarUrl: '' }));
      return;
    }
    setRemovingAvatar(true);
    try {
      const response = await userApi.deleteMyAvatar();
      setForm(prev => ({ ...prev, avatarUrl: '' }));
      setHasServerAvatar(false);
      if (response?.data) {
        syncCurrentUser(response.data);
      } else {
        syncCurrentUser({ ...currentUser, avatarUrl: null, avatar: '' });
      }
      toast.success('প্রোফাইল ছবি সরানো হয়েছে।');
    } catch (err) {
      toast.error(err?.message || 'প্রোফাইল ছবি সরানো যায়নি।');
    } finally {
      setRemovingAvatar(false);
    }
  };

  const saveProfile = async event => {
    event.preventDefault();
    if (!form.name.trim()) {
      toast.error('Name is required.');
      return;
    }
    setSavingProfile(true);
    try {
      const response = await userApi.updateMyProfile({
        name: form.name.trim(),
        phone: form.phone.trim(),
        avatarUrl: form.avatarUrl.trim(),
        language: form.language || 'bn',
      });
      const updatedUser = response?.data || {
        ...currentUser,
        name: form.name.trim(),
        phone: form.phone.trim(),
        avatarUrl: form.avatarUrl.trim() || null,
        language: form.language || 'bn',
      };
      syncCurrentUser(updatedUser);
      setHasServerAvatar(Boolean(updatedUser.avatarUrl));
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err?.message || 'প্রোফাইল আপডেট করা যায়নি।');
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async event => {
    event.preventDefault();
    if (!passwords.current) {
      toast.error('Current password is required.');
      return;
    }
    if (!isStrongBackendPassword(passwords.next)) {
      toast.error(PASSWORD_RULE_MESSAGE);
      return;
    }
    setSavingPassword(true);
    try {
      await userApi.changeMyPassword({
        currentPassword: passwords.current,
        newPassword: passwords.next,
      });
      toast.success('Password updated.');
      setPasswords({ current: '', next: '' });
    } catch (err) {
      toast.error(err?.message || 'পাসওয়ার্ড পরিবর্তন করা যায়নি।');
    } finally {
      setSavingPassword(false);
    }
  };

  if (loadingProfile) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-56 rounded-xl" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    );
  }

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
              {form.avatarUrl ? (
                <img
                  src={form.avatarUrl}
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
                disabled={uploading || removingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-dark transition hover:bg-slate-50 disabled:opacity-60"
              >
                <FiCamera size={13} />
                {uploading ? 'Uploading...' : 'Upload Photo'}
              </button>
              {(form.avatarUrl || hasServerAvatar) && (
                <button
                  type="button"
                  disabled={removingAvatar}
                  onClick={handleRemoveAvatar}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
                >
                  <FiTrash2 size={12} />{' '}
                  {removingAvatar ? 'Removing...' : 'Remove'}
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
              Avatar URL (Optional)
              <input
                type="url"
                value={form.avatarUrl}
                onChange={event =>
                  setForm({ ...form, avatarUrl: event.target.value })
                }
                placeholder="https://example.com/avatar.jpg"
                className={inputCls}
              />
            </label>

            <label className="block text-xs font-semibold text-dark">
              Language
              <select
                value={form.language}
                onChange={event =>
                  setForm({ ...form, language: event.target.value })
                }
                className={inputCls}
              >
                <option value="bn">বাংলা (bn)</option>
                <option value="en">English (en)</option>
              </select>
            </label>

            <label className="block text-xs font-semibold text-dark">
              Email
              <input
                type="email"
                value={currentUser?.email || ''}
                disabled
                className={`${inputCls} bg-slate-50 text-dark-muted`}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={savingProfile || uploading}
            className="mt-4 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover disabled:opacity-60"
          >
            {savingProfile ? 'Saving...' : 'Save Changes'}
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
                placeholder="Min 8 characters, letters + numbers"
                className={inputCls}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="mt-4 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover disabled:opacity-60"
          >
            {savingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default Profile;
