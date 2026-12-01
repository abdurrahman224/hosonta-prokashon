import { useEffect, useState } from 'react';
import {
  FiBriefcase,
  FiCheck,
  FiEdit2,
  FiHome,
  FiMapPin,
  FiPhone,
  FiPlus,
  FiTrash2,
  FiX,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import ConfirmModal from '../../../components/dashboard/ConfirmModal';
import { useAuth } from '../../../features/auth/useAuth';
import { getAddresses, saveAddresses } from '../../../utils/userStorage';

const locations = {
  ঢাকা: [
    'ঢাকা',
    'গাজীপুর',
    'নারায়ণগঞ্জ',
    'নরসিংদী',
    'মানিকগঞ্জ',
    'মুন্সীগঞ্জ',
    'টাঙ্গাইল',
    'কিশোরগঞ্জ',
    'ফরিদপুর',
    'রাজবাড়ী',
    'গোপালগঞ্জ',
    'মাদারীপুর',
    'শরীয়তপুর',
  ],
  চট্টগ্রাম: [
    'চট্টগ্রাম',
    'কক্সবাজার',
    'কুমিল্লা',
    'ব্রাহ্মণবাড়িয়া',
    'চাঁদপুর',
    'ফেনী',
    'নোয়াখালী',
    'লক্ষ্মীপুর',
    'খাগড়াছড়ি',
    'রাঙ্গামাটি',
    'বান্দরবান',
  ],
  রাজশাহী: [
    'রাজশাহী',
    'নাটোর',
    'নওগাঁ',
    'চাঁপাইনবাবগঞ্জ',
    'পাবনা',
    'বগুড়া',
    'জয়পুরহাট',
    'সিরাজগঞ্জ',
  ],
  খুলনা: [
    'খুলনা',
    'বাগেরহাট',
    'সাতক্ষীরা',
    'যশোর',
    'ঝিনাইদহ',
    'মাগুরা',
    'নড়াইল',
    'কুষ্টিয়া',
    'চুয়াডাঙ্গা',
    'মেহেরপুর',
  ],
  বরিশাল: ['বরিশাল', 'ভোলা', 'পটুয়াখালী', 'পিরোজপুর', 'বরগুনা', 'ঝালকাঠি'],
  সিলেট: ['সিলেট', 'মৌলভীবাজার', 'হবিগঞ্জ', 'সুনামগঞ্জ'],
  রংপুর: [
    'রংপুর',
    'দিনাজপুর',
    'গাইবান্ধা',
    'কুড়িগ্রাম',
    'লালমনিরহাট',
    'নীলফামারী',
    'পঞ্চগড়',
    'ঠাকুরগাঁও',
  ],
  ময়মনসিংহ: ['ময়মনসিংহ', 'জামালপুর', 'নেত্রকোণা', 'শেরপুর'],
};
const divisions = Object.keys(locations);

const labelOptions = [
  { value: 'বাড়ি', icon: FiHome },
  { value: 'অফিস', icon: FiBriefcase },
  { value: 'অন্যান্য', icon: FiMapPin },
];

const emptyForm = {
  name: '',
  phone: '',
  division: '',
  district: '',
  area: '',
  detail: '',
  label: 'বাড়ি',
  isDefault: false,
};

const persist = (userId, list) => {
  try {
    saveAddresses(userId, list);
    return true;
  } catch {
    return false;
  }
};

const normalizeDigits = value =>
  value.replace(/[০-৯]/g, digit => '০১২৩৪৫৬৭৮৯'.indexOf(digit));

const isValidPhone = value =>
  /^01[3-9]\d{8}$/.test(normalizeDigits(value).replace(/[\s-]/g, ''));

const fullAddress = address =>
  address.detail || address.area || address.district || address.division
    ? [address.detail, address.area, address.district, address.division]
        .filter(Boolean)
        .join(', ')
    : (address.address ?? '');

function Addresses() {
  const { currentUser } = useAuth();
  const [addresses, setAddresses] = useState(
    () => getAddresses(currentUser.id) ?? [],
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);

  const save = next => {
    if (!persist(currentUser.id, next)) {
      toast.error('ঠিকানা সংরক্ষণ করা যায়নি।');
      return false;
    }
    setAddresses(next);
    return true;
  };

  const update = (name, value) => {
    setForm(current => {
      const next = { ...current, [name]: value };
      if (name === 'division') next.district = '';
      return next;
    });
    if (errors[name]) setErrors(current => ({ ...current, [name]: undefined }));
  };

  const openAdd = () => {
    setEditingId(null);
    setForm({
      ...emptyForm,
      name: currentUser.name ?? '',
      isDefault: addresses.length === 0,
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = address => {
    setEditingId(address.id);
    setForm({
      ...emptyForm,
      ...address,
      label: address.label || 'বাড়ি',
      detail: address.detail ?? address.address ?? '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingId(null);
    setErrors({});
  };

  const handleSubmit = event => {
    event.preventDefault();
    const nextErrors = {};
    if (form.name.trim().length < 3) nextErrors.name = 'পূর্ণ নাম লিখুন।';
    if (!isValidPhone(form.phone))
      nextErrors.phone = 'সঠিক নম্বর দিন (যেমন: 01712345678)।';
    if (!form.division) nextErrors.division = 'বিভাগ নির্বাচন করুন।';
    if (!form.district) nextErrors.district = 'জেলা নির্বাচন করুন।';
    if (!form.area.trim()) nextErrors.area = 'উপজেলা/থানা বা এলাকা লিখুন।';
    if (form.detail.trim().length < 5)
      nextErrors.detail = 'বিস্তারিত ঠিকানা লিখুন।';
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    const cleaned = {
      ...form,
      name: form.name.trim(),
      phone: normalizeDigits(form.phone).replace(/[\s-]/g, ''),
      area: form.area.trim(),
      detail: form.detail.trim(),
    };
    cleaned.address = fullAddress(cleaned);

    let next = editingId
      ? addresses.map(item =>
          item.id === editingId ? { ...item, ...cleaned } : item,
        )
      : [{ ...cleaned, id: `address-${Date.now()}` }, ...addresses];
    const targetId = editingId ?? next[0].id;
    if (cleaned.isDefault || next.length === 1) {
      next = next.map(item => ({ ...item, isDefault: item.id === targetId }));
    } else if (!next.some(item => item.isDefault)) {
      next[0] = { ...next[0], isDefault: true };
    }

    if (!save(next)) return;
    toast.success(
      editingId ? 'ঠিকানা আপডেট হয়েছে।' : 'নতুন ঠিকানা যোগ হয়েছে।',
    );
    closeModal();
  };

  const makeDefault = id => {
    const next = addresses
      .map(item => ({ ...item, isDefault: item.id === id }))
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
    if (save(next)) toast.success('ডিফল্ট ঠিকানা পরিবর্তন হয়েছে।');
  };

  const confirmDelete = () => {
    let next = addresses.filter(item => item.id !== deleteTarget.id);
    if (next.length && !next.some(item => item.isDefault)) {
      next = next.map((item, index) => ({ ...item, isDefault: index === 0 }));
    }
    if (save(next)) toast.success('ঠিকানা মুছে ফেলা হয়েছে।');
    setDeleteTarget(null);
  };

  const editingIsDefault = Boolean(
    editingId && addresses.find(a => a.id === editingId)?.isDefault,
  );

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-heading text-lg font-bold text-dark sm:text-xl">
            আমার ঠিকানা
          </h1>
          <p className="mt-0.5 text-xs text-dark-muted">
            ডেলিভারির ঠিকানা পরিচালনা করুন।
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-dark transition hover:bg-primary-hover"
        >
          <FiPlus size={14} /> নতুন ঠিকানা
        </button>
      </div>

      {addresses.length ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {addresses.map(address => {
            const Icon =
              address.label === 'অফিস'
                ? FiBriefcase
                : address.label === 'বাড়ি'
                  ? FiHome
                  : FiMapPin;
            return (
              <article
                key={address.id}
                className={`flex flex-col overflow-hidden rounded-xl border bg-white ${
                  address.isDefault ? 'border-primary/70' : 'border-slate-200/80'
                }`}
              >
                <div className="flex-1 p-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm text-dark">
                      <Icon />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-xs font-bold text-dark sm:text-sm">
                        {address.name}
                      </h2>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-dark-muted">
                        <FiPhone className="shrink-0" size={11} />
                        {address.phone}
                      </p>
                    </div>
                    {address.label && (
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-dark-muted">
                        {address.label}
                      </span>
                    )}
                  </div>
                  <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-dark-muted">
                    {fullAddress(address)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-3.5 py-2">
                  {address.isDefault ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-dark">
                      <FiCheck
                        className="rounded-full bg-primary p-0.5 text-xs"
                        aria-hidden="true"
                      />
                      ডিফল্ট
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => makeDefault(address.id)}
                      className="text-[11px] font-semibold text-dark-muted underline-offset-2 hover:text-dark hover:underline"
                    >
                      ডিফল্ট করুন
                    </button>
                  )}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(address)}
                      aria-label="ঠিকানা এডিট করুন"
                      title="এডিট"
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-xs text-dark transition hover:bg-slate-50"
                    >
                      <FiEdit2 />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(address)}
                      aria-label="ঠিকানা ডিলিট করুন"
                      title="ডিলিট"
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-red-200 bg-white text-xs text-red-600 transition hover:bg-red-50"
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}

          <button
            type="button"
            onClick={openAdd}
            className="hidden min-h-[7.5rem] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white/70 text-xs font-semibold text-dark-muted transition hover:border-primary hover:bg-white hover:text-dark md:flex"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-sm">
              <FiPlus />
            </span>
            নতুন ঠিকানা যোগ করুন
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center">
          <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-base text-dark-muted">
            <FiMapPin aria-hidden="true" />
          </span>
          <p className="mt-2.5 text-sm font-semibold text-dark">
            কোনো ঠিকানা সংরক্ষিত নেই
          </p>
          <p className="mt-0.5 text-xs text-dark-muted">
            ডেলিভারির জন্য একটি ঠিকানা যোগ করুন।
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-dark transition hover:bg-primary-hover"
          >
            <FiPlus size={14} /> নতুন ঠিকানা যোগ করুন
          </button>
        </div>
      )}

      {modalOpen && (
        <AddressModal
          title={editingId ? 'ঠিকানা এডিট' : 'নতুন ঠিকানা'}
          form={form}
          errors={errors}
          update={update}
          onSubmit={handleSubmit}
          onClose={closeModal}
          submitLabel={editingId ? 'আপডেট' : 'সংরক্ষণ'}
          defaultLocked={addresses.length === 0 || editingIsDefault}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="ঠিকানা মুছে ফেলবেন?"
        message="এই কাজটি পরে ফিরিয়ে আনা যাবে না।"
        confirmLabel="ডিলিট"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

function AddressModal({
  title,
  form,
  errors,
  update,
  onSubmit,
  onClose,
  submitLabel,
  defaultLocked,
}) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = event => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const labels = labelOptions.some(item => item.value === form.label)
    ? labelOptions
    : [...labelOptions, { value: form.label, icon: FiMapPin }];

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="বন্ধ করুন"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-dark/55"
        tabIndex={-1}
      />

      <form
        onSubmit={onSubmit}
        noValidate
        className="relative flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:max-w-md sm:rounded-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="font-heading text-sm font-bold text-dark sm:text-base">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="flex h-7 w-7 items-center justify-center rounded-full text-sm text-dark-muted hover:bg-slate-100 hover:text-dark"
          >
            <FiX />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Field
              label="পূর্ণ নাম"
              value={form.name}
              error={errors.name}
              onChange={v => update('name', v)}
              placeholder="প্রাপকের নাম"
              autoComplete="name"
            />
            <Field
              label="মোবাইল নম্বর"
              value={form.phone}
              error={errors.phone}
              onChange={v => update('phone', v)}
              placeholder="01XXXXXXXXX"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Select
              label="বিভাগ"
              value={form.division}
              error={errors.division}
              onChange={v => update('division', v)}
              placeholder="বিভাগ"
              options={divisions}
            />
            <Select
              label="জেলা"
              value={form.district}
              error={errors.district}
              onChange={v => update('district', v)}
              placeholder={form.division ? 'জেলা' : 'আগে বিভাগ'}
              options={locations[form.division] ?? []}
              disabled={!form.division}
            />
            <div className="col-span-2">
              <Field
                label="এলাকা / থানা"
                value={form.area}
                error={errors.area}
                onChange={v => update('area', v)}
                placeholder="যেমন: মিরপুর, ধানমন্ডি"
              />
            </div>
            <div className="col-span-2">
              <Field
                label="বিস্তারিত ঠিকানা"
                value={form.detail}
                error={errors.detail}
                onChange={v => update('detail', v)}
                placeholder="বাসা/ফ্ল্যাট নম্বর, রোড"
                textarea
                rows={2}
              />
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-semibold text-dark-muted">
              ঠিকানার ধরন
            </p>
            <div className="grid grid-cols-3 gap-2">
              {labels.map(({ value, icon: Icon }) => {
                const active = form.label === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => update('label', value)}
                    aria-pressed={active}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-dark bg-dark text-white'
                        : 'border-slate-200 bg-white text-dark hover:bg-slate-50'
                    }`}
                  >
                    <Icon size={12} /> {value}
                  </button>
                );
              })}
            </div>
          </div>

          <label
            className={`flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 ${defaultLocked ? 'opacity-60' : 'cursor-pointer'}`}
          >
            <span className="text-xs font-medium text-dark">
              ডিফল্ট ঠিকানা হিসেবে সেট করুন
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={form.isDefault}
              disabled={defaultLocked}
              onChange={event => update('isDefault', event.target.checked)}
              className="peer sr-only"
            />
            <span
              className="relative h-5 w-9 shrink-0 rounded-full bg-dark/20 transition peer-checked:bg-primary after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-4"
              aria-hidden="true"
            />
          </label>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 bg-white px-4 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-dark hover:bg-slate-50"
          >
            বাতিল
          </button>
          <button
            type="submit"
            className="rounded-lg bg-primary px-4 py-1.5 text-xs font-bold text-dark hover:bg-primary-hover"
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

const inputClass = error =>
  `w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-dark outline-none transition placeholder:text-dark-muted/60 focus:border-primary disabled:bg-slate-50 disabled:text-dark-muted sm:text-sm ${
    error ? 'border-red-500' : 'border-slate-200'
  }`;

function Field({
  label,
  value,
  error,
  onChange,
  placeholder,
  textarea = false,
  rows,
  type = 'text',
  ...rest
}) {
  const Element = textarea ? 'textarea' : 'input';
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-dark">
        {label}
      </span>
      <Element
        type={textarea ? undefined : type}
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={placeholder}
        rows={textarea ? rows : undefined}
        className={`${inputClass(error)} ${textarea ? 'resize-none leading-5' : ''}`}
        {...rest}
      />
      {error && (
        <span className="mt-0.5 block text-[11px] text-red-600">{error}</span>
      )}
    </label>
  );
}

function Select({
  label,
  value,
  error,
  onChange,
  placeholder,
  options,
  disabled = false,
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-dark">
        {label}
      </span>
      <select
        value={value}
        disabled={disabled}
        onChange={event => onChange(event.target.value)}
        className={inputClass(error)}
      >
        <option value="">{placeholder}</option>
        {options.map(option => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {error && (
        <span className="mt-0.5 block text-[11px] text-red-600">{error}</span>
      )}
    </label>
  );
}

export default Addresses;
