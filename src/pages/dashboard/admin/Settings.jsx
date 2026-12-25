import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  FiArrowDown,
  FiArrowUp,
  FiBookOpen,
  FiCode,
  FiEye,
  FiEyeOff,
  FiGlobe,
  FiLayers,
  FiLoader,
  FiPlus,
  FiRefreshCw,
  FiRotateCcw,
  FiSave,
  FiTrash2,
  FiTruck,
} from 'react-icons/fi';
import PageHeader from '../../../components/dashboard/PageHeader';
import { adminApi } from '../../../features/dashboard/admin/adminApi';
import { storefrontApi } from '../../../features/storefront/storefrontApi';
import {
  mergeSiteInfo,
  refreshPublicSettings,
} from '../../../hooks/usePublicSettings';

const TABS = [
  { id: 'site', label: 'Site & Contact', icon: FiGlobe },
  { id: 'publicInfo', label: 'Public stats & contact', icon: FiGlobe },
  { id: 'homepage', label: 'Homepage Sections', icon: FiLayers },
  { id: 'commerce', label: 'Delivery & Payout', icon: FiTruck },
  { id: 'terms', label: 'Publishing Terms', icon: FiBookOpen },
  { id: 'advanced', label: 'Advanced', icon: FiCode },
];

const CONTACT_INFO_FIELDS = [
  { key: 'phone', label: 'Phone' },
  { key: 'email', label: 'Email' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'address', label: 'Address' },
  { key: 'officeHours', label: 'Office hours' },
  { key: 'mapUrl', label: 'Map URL', type: 'url' },
  { key: 'facebookUrl', label: 'Facebook URL', type: 'url' },
  { key: 'youtubeUrl', label: 'YouTube URL', type: 'url' },
  { key: 'instagramUrl', label: 'Instagram URL', type: 'url' },
];
const CONTACT_INFO_DEFAULTS = Object.fromEntries(
  CONTACT_INFO_FIELDS.map(field => [field.key, '']),
);

const SITE_FIELDS = [
  { key: 'siteName', label: 'প্রতিষ্ঠানের নাম', placeholder: 'হসন্ত প্রকাশন' },
  { key: 'phone', label: 'ফোন নম্বর', placeholder: '01XXX-XXXXXX' },
  { key: 'whatsapp', label: 'WhatsApp নম্বর', placeholder: '01XXX-XXXXXX' },
  {
    key: 'email',
    label: 'ইমেইল',
    placeholder: 'info@example.com',
    type: 'email',
  },
  {
    key: 'address',
    label: 'ঠিকানা',
    placeholder: 'বাসা, রোড, এলাকা, শহর',
    wide: true,
  },
  {
    key: 'about',
    label: 'ফুটারের পরিচিতি লেখা',
    placeholder: 'প্রকাশনী সম্পর্কে ছোট একটি লাইন',
    wide: true,
    multiline: true,
  },
];

const SOCIAL_FIELDS = [
  { key: 'facebook', label: 'Facebook পেজ' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'website', label: 'অন্য ওয়েবসাইট' },
  { key: 'websiteLabel', label: 'অন্য ওয়েবসাইটের নাম', notUrl: true },
];

// Same keys and order as the author's Publishing Terms page.
const TERM_SECTIONS = [
  { key: 'originality_copyright', title: 'Originality & Copyright Ownership' },
  { key: 'content_guidelines', title: 'Content & Community Guidelines' },
  { key: 'formatting_cover_specs', title: 'Formatting & Cover Specifications' },
  { key: 'editorial_verification', title: 'Editorial Verification Process' },
  { key: 'pricing_royalty_payment', title: 'Pricing, Royalty & Payment Terms' },
];

const BOOK_SOURCES = [
  { value: 'category', label: 'ক্যাটাগরি' },
  { value: 'newest', label: 'নতুন বই' },
  { value: 'preorder', label: 'প্রি-অর্ডার' },
];

const inputCls =
  'mt-1.5 w-full rounded-lg border border-dark/15 bg-white px-3 py-2 text-sm font-normal text-dark outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20';
const labelCls = 'block text-sm font-semibold text-dark';
const CURRENT_YEAR = new Date().getFullYear();
const AMOUNT = /^\d+(?:\.\d{1,2})?$/;

const rowCls =
  'grid grid-cols-[96px_minmax(170px,1.4fr)_minmax(130px,1fr)_minmax(150px,1fr)_80px_96px] items-center gap-3 px-5 py-3';
const fieldCls =
  'h-11 w-full min-w-0 rounded-lg border border-dark/15 bg-white px-3 text-sm text-dark outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-cream';
const iconBtnBase =
  'inline-flex h-11 w-11 items-center justify-center rounded-lg transition disabled:cursor-not-allowed disabled:opacity-40';
const iconBtn = `${iconBtnBase} border border-dark/15 bg-white text-dark hover:bg-cream`;

function isUrl(value) {
  return /^https?:\/\/\S+$/i.test(value);
}

function Card({ title, description, children, footer }) {
  return (
    <section className="rounded-xl border border-dark/10 bg-white">
      <div className="border-b border-dark/10 px-5 py-4">
        <h2 className="font-heading text-base font-bold text-dark">{title}</h2>
        {description && (
          <p className="mt-0.5 text-xs text-dark-muted">{description}</p>
        )}
      </div>
      <div className="p-5">{children}</div>
      {footer && (
        <div className="flex justify-end border-t border-dark/10 px-5 py-3">
          {footer}
        </div>
      )}
    </section>
  );
}

function SaveButton({ saving, onClick, label = 'Save changes' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={saving}
      className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-dark transition hover:bg-primary-hover disabled:opacity-50"
    >
      <FiSave />
      {saving ? 'Saving...' : label}
    </button>
  );
}

function IconButton({ label, className = iconBtn, children, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={className}
      {...props}
    >
      {children}
    </button>
  );
}

function HomepageSections({
  sections,
  savedSections,
  onChange,
  categories,
  categoryLoadError,
  saving,
  onSave,
}) {
  const dirty = JSON.stringify(sections) !== JSON.stringify(savedSections);
  const visible = sections.filter(section => section.enabled !== false);

  const update = (index, patch) =>
    onChange(
      sections.map((section, i) =>
        i === index ? { ...section, ...patch } : section,
      ),
    );

  const move = (index, step) => {
    const next = [...sections];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    onChange(next);
  };

  const add = () =>
    onChange([
      ...sections,
      {
        title: '',
        source: 'category',
        categoryId: categories[0]?.id || '',
        enabled: true,
        limit: 20,
      },
    ]);

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-dark/10 bg-white">
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <div>
            <h2 className="font-heading text-lg font-bold text-dark">
              হোমপেজ সেকশন
            </h2>
            <p className="text-xs text-dark-muted">
              বেস্টসেলার সেকশনটি স্থায়ী। এখানে যোগ করা সেকশনগুলো প্যাকেজ ও লেখকের পরে দেখাবে।
              মোট {sections.length}টি, দেখাচ্ছে {visible.length}টি
            </p>
          </div>
          <IconButton
            label="নতুন সেকশন যোগ করুন"
            onClick={add}
            className={`${iconBtnBase} bg-primary text-dark hover:bg-primary-hover`}
          >
            <FiPlus size={20} />
          </IconButton>
        </div>

        {categoryLoadError && (
          <p
            role="alert"
            className="mx-5 mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {categoryLoadError}
          </p>
        )}

        <div className="overflow-x-auto border-t border-dark/10">
          <div className="min-w-[840px]">
            <div
              className={`${rowCls} bg-cream text-sm font-semibold text-dark`}
            >
              <span>ক্রম</span>
              <span>সেকশনের নাম</span>
              <span>বইয়ের উৎস</span>
              <span>ক্যাটাগরি</span>
              <span>বই</span>
              <span />
            </div>

            {sections.map((section, index) => {
              const shown = section.enabled !== false;
              const isCategory = section.source === 'category';
              return (
                <div
                  key={index}
                  className={`${rowCls} border-t border-dark/10`}
                >
                  <div className="flex gap-1">
                    <IconButton
                      label="উপরে নিন"
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <FiArrowUp />
                    </IconButton>
                    <IconButton
                      label="নিচে নিন"
                      disabled={index === sections.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <FiArrowDown />
                    </IconButton>
                  </div>
                  <input
                    aria-label="সেকশনের নাম"
                    value={section.title || ''}
                    onChange={event =>
                      update(index, { title: event.target.value })
                    }
                    placeholder="যেমন: ইসলামি বই"
                    className={`${fieldCls} font-semibold`}
                  />
                  <select
                    aria-label="বইয়ের উৎস"
                    value={section.source}
                    onChange={event => {
                      const source = event.target.value;
                      update(index, {
                        source,
                        categoryId:
                          source === 'category'
                            ? section.categoryId || categories[0]?.id || ''
                            : '',
                      });
                    }}
                    className={fieldCls}
                  >
                    {section.source === 'popular' && (
                      <option value="popular" disabled>
                        স্থায়ী বেস্টসেলার (মুছে ফেলুন)
                      </option>
                    )}
                    {BOOK_SOURCES.map(source => (
                      <option key={source.value} value={source.value}>
                        {source.label}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="ক্যাটাগরি"
                    value={section.categoryId || ''}
                    disabled={!isCategory}
                    onChange={event =>
                      update(index, { categoryId: event.target.value })
                    }
                    className={fieldCls}
                  >
                    <option value="">{isCategory ? 'বেছে নিন' : '—'}</option>
                    {categories.map(category => (
                      <option key={category.id} value={category.id}>
                        {category.nameBn || category.nameEn}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="বইয়ের সংখ্যা"
                    type="number"
                    min="1"
                    max="48"
                    value={section.limit ?? 20}
                    onChange={event =>
                      update(index, {
                        limit: Math.max(
                          1,
                          Math.min(48, Number(event.target.value) || 1),
                        ),
                      })
                    }
                    className={fieldCls}
                  />
                  <div className="flex gap-1">
                    <IconButton
                      label={shown ? 'লুকান' : 'দেখান'}
                      onClick={() => update(index, { enabled: !shown })}
                    >
                      {shown ? (
                        <FiEye />
                      ) : (
                        <FiEyeOff className="text-dark-muted" />
                      )}
                    </IconButton>
                    <IconButton
                      label="মুছুন"
                      onClick={() =>
                        onChange(sections.filter((_, i) => i !== index))
                      }
                    >
                      <FiTrash2 className="text-red-600" />
                    </IconButton>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {sections.length === 0 && (
          <p className="px-5 py-8 text-center text-sm text-dark-muted">
            এখনো কোনো সেকশন নেই। উপরের + আইকনে চাপ দিন।
          </p>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-dark/10 px-5 py-3">
          {dirty && (
            <span className="mr-auto text-sm text-dark-muted">
              পরিবর্তন এখনো সেভ হয়নি
            </span>
          )}
          <IconButton
            label="পরিবর্তন বাতিল করুন"
            disabled={!dirty || saving}
            onClick={() => onChange(savedSections)}
          >
            <FiRotateCcw />
          </IconButton>
          <IconButton
            label="হোমপেজ সেভ করুন"
            disabled={!dirty || saving}
            onClick={onSave}
            className={`${iconBtnBase} bg-dark text-white`}
          >
            {saving ? <FiLoader className="animate-spin" /> : <FiSave />}
          </IconButton>
        </div>
      </section>

      <section className="rounded-xl border border-dark/10 bg-white p-5">
        <h2 className="font-heading text-base font-bold text-dark">
          হোমপেজে যে ক্রমে দেখাবে
        </h2>
        {visible.map((section, index) => (
          <div key={index} className="mt-4">
            <p className="mb-2 text-sm font-semibold text-dark">
              {section.title || 'নামহীন সেকশন'}
            </p>
            <div className="grid grid-cols-6 gap-3" aria-hidden="true">
              {Array.from(
                { length: Math.min(6, section.limit ?? 20) },
                (_, i) => (
                  <div key={i} className="aspect-[2/3] rounded bg-dark/10" />
                ),
              )}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

function Settings() {
  const [tab, setTab] = useState('site');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState('');
  const [apiSettingsLoading, setApiSettingsLoading] = useState(true);
  const [apiSettingsError, setApiSettingsError] = useState('');
  const [foundedYear, setFoundedYear] = useState('');
  const [contactInfo, setContactInfo] = useState({});
  const [contactInfoLoaded, setContactInfoLoaded] = useState(false);

  const [site, setSite] = useState(() => mergeSiteInfo({}));
  const [charges, setCharges] = useState({ insideDhaka: '', outsideDhaka: '' });
  const [minWithdraw, setMinWithdraw] = useState('');
  const [terms, setTerms] = useState({});
  const [homeSections, setHomeSections] = useState([]);
  const [savedHome, setSavedHome] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryLoadError, setCategoryLoadError] = useState('');

  useEffect(() => {
    let active = true;
    storefrontApi
      .getCategories()
      .then(response => {
        if (!active) return;
        setCategories(
          Array.isArray(response?.flat)
            ? response.flat
            : Array.isArray(response?.data)
              ? response.data
              : [],
        );
        setCategoryLoadError('');
      })
      .catch(error => {
        if (active) {
          setCategoryLoadError(error.message || 'ক্যাটাগরি লোড করা যায়নি।');
        }
      });
    storefrontApi
      .getPublicSettings()
      .then(response => {
        if (!active) return;
        const data = response?.data || {};
        setSite(mergeSiteInfo(data.site_info));
        setCharges({
          insideDhaka: String(data.delivery_charges?.insideDhaka ?? ''),
          outsideDhaka: String(data.delivery_charges?.outsideDhaka ?? ''),
        });
        setMinWithdraw(String(data.min_withdraw ?? ''));
        setTerms(data.publishing_terms?.sections || {});
        const home = Array.isArray(data.home_sections?.sections)
          ? data.home_sections.sections
          : [];
        setHomeSections(home);
        setSavedHome(home);
        setLoadError('');
      })
      .catch(error => {
        if (active) setLoadError(error.message || 'Failed to load settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    let active = true;
    Promise.all([
      adminApi.getSetting('founded_year'),
      adminApi.getSetting('contact_info'),
    ])
      .then(([yearResponse, contactResponse]) => {
        if (!active) return;
        const yearValue =
          yearResponse?.data?.value ?? yearResponse?.value ?? '';
        const rawContactInfo =
          contactResponse?.data?.value ?? contactResponse?.value;
        if (
          !rawContactInfo ||
          typeof rawContactInfo !== 'object' ||
          Array.isArray(rawContactInfo)
        ) {
          throw new Error('Stored contact_info must be an object.');
        }
        if (Object.keys(rawContactInfo).length > 30) {
          throw new Error('Stored contact_info has more than 30 fields.');
        }
        const fields = { ...rawContactInfo };
        if (
          Object.values(fields).some(
            value => typeof value !== 'string' || value.length > 1000,
          )
        ) {
          throw new Error(
            'Stored contact_info must contain no more than 30 strings of up to 1,000 characters.',
          );
        }
        setFoundedYear(
          yearValue === null || yearValue === undefined
            ? ''
            : String(yearValue),
        );
        setContactInfo(fields);
        setContactInfoLoaded(true);
      })
      .catch(error => {
        if (active) {
          setContactInfoLoaded(false);
          setApiSettingsError(
            error.message || 'Public settings could not be loaded.',
          );
        }
      })
      .finally(() => {
        if (active) setApiSettingsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const save = async (section, key, value, message) => {
    setSaving(section);
    try {
      await adminApi.updateSetting(key, value);
      refreshPublicSettings();
      toast.success(message);
      return true;
    } catch (error) {
      toast.error(error.message || 'Failed to save setting.');
      return false;
    } finally {
      setSaving('');
    }
  };

  const saveSite = () => {
    if (!site.siteName.trim()) {
      toast.error('প্রতিষ্ঠানের নাম দিন।');
      return;
    }
    if (site.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(site.email.trim())) {
      toast.error('ইমেইল ঠিকানাটি সঠিক নয়।');
      return;
    }
    const badLink = SOCIAL_FIELDS.find(
      field =>
        !field.notUrl &&
        site[field.key].trim() &&
        !isUrl(site[field.key].trim()),
    );
    if (badLink) {
      toast.error(`${badLink.label}: লিংক https:// দিয়ে শুরু হতে হবে।`);
      return;
    }
    const value = Object.fromEntries(
      [...SITE_FIELDS, ...SOCIAL_FIELDS].map(field => [
        field.key,
        site[field.key].trim(),
      ]),
    );
    save('site', 'site_info', value, 'সাইট ও যোগাযোগের তথ্য সেভ হয়েছে।');
  };

  const saveCharges = () => {
    const inside = charges.insideDhaka.trim();
    const outside = charges.outsideDhaka.trim();
    if (!AMOUNT.test(inside) || !AMOUNT.test(outside)) {
      toast.error('ডেলিভারি চার্জ সঠিক টাকার অঙ্কে দিন (যেমন 60 বা 120.50)।');
      return;
    }
    save(
      'charges',
      'delivery_charges',
      { insideDhaka: Number(inside), outsideDhaka: Number(outside) },
      'ডেলিভারি চার্জ সেভ হয়েছে।',
    );
  };

  const saveMinWithdraw = () => {
    const amount = minWithdraw.trim();
    if (!AMOUNT.test(amount)) {
      toast.error('সর্বনিম্ন উত্তোলনের পরিমাণ সঠিক টাকার অঙ্কে দিন।');
      return;
    }
    save(
      'withdraw',
      'min_withdraw',
      Number(amount),
      'সর্বনিম্ন উত্তোলন সেভ হয়েছে।',
    );
  };

  const saveTerms = () => {
    const sections = Object.fromEntries(
      TERM_SECTIONS.map(section => [
        section.key,
        String(terms[section.key] || '').trim(),
      ]),
    );
    save(
      'terms',
      'publishing_terms',
      { sections },
      'প্রকাশনা শর্তাবলী সেভ হয়েছে।',
    );
  };

  const saveHomeSections = async () => {
    const sections = homeSections.filter(section => section.source !== 'popular');
    const invalid = sections.find(
      section =>
        !String(section.title || '').trim() ||
        (section.source === 'category' && !section.categoryId),
    );
    if (invalid) {
      toast.error('প্রতিটি section-এর নাম ও category পূরণ করুন।');
      return;
    }
    const ok = await save(
      'homepage',
      'home_sections',
      { sections },
      'Homepage sections সেভ হয়েছে।',
    );
    if (ok) {
      setHomeSections(sections);
      setSavedHome(sections);
    }
  };

  const setSiteField = (key, value) =>
    setSite(current => ({ ...current, [key]: value }));

  const saveFoundedYear = async () => {
    const year = Number(foundedYear);
    if (
      !/^\d{4}$/.test(foundedYear) ||
      !Number.isInteger(year) ||
      year < 1900 ||
      year > CURRENT_YEAR
    ) {
      toast.error(`Enter a whole year from 1900 to ${CURRENT_YEAR}.`);
      return;
    }

    setSaving('founded_year');
    try {
      await adminApi.updateSetting('founded_year', year);
      toast.success('Founded year saved.');
    } catch (error) {
      toast.error(error.message || 'Failed to save founded year.');
    } finally {
      setSaving('');
    }
  };

  const saveContactInfo = async () => {
    if (!contactInfoLoaded) {
      toast.error('Load the current contact settings before saving.');
      return;
    }
    const fields = Object.entries(contactInfo);
    if (
      fields.length > 30 ||
      fields.some(
        ([, value]) => typeof value !== 'string' || value.length > 1000,
      )
    ) {
      toast.error('Contact info must have up to 30 string fields, each up to 1,000 characters.');
      return;
    }

    setSaving('contact_info');
    try {
      await adminApi.updateSetting('contact_info', contactInfo);
      toast.success('Contact information saved.');
    } catch (error) {
      toast.error(error.message || 'Failed to save contact information.');
    } finally {
      setSaving('');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="সাইটের তথ্য, ডেলিভারি চার্জ, লেখকের পেমেন্ট ও প্রকাশনা শর্তাবলী এখান থেকে পরিবর্তন করুন।"
      />

      <div className="flex flex-wrap gap-2">
        {TABS.map(item => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                active
                  ? 'bg-dark text-white'
                  : 'border border-dark/10 bg-white text-dark hover:bg-cream'
              }`}
            >
              <Icon /> {item.label}
            </button>
          );
        })}
      </div>

      {loadError && tab !== 'advanced' && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setApiSettingsLoading(true);
              setApiSettingsError('');
              setReloadKey(key => key + 1);
            }}
            className="inline-flex items-center gap-1.5 font-semibold"
          >
            <FiRefreshCw /> আবার চেষ্টা করুন
          </button>
        </div>
      )}

      {loading && tab !== 'advanced' ? (
        <p className="py-10 text-center text-sm text-dark-muted">
          Loading settings...
        </p>
      ) : (
        <>
          {tab === 'site' && (
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <Card
                title="সাইট ও যোগাযোগের তথ্য"
                description="ফুটার ও যোগাযোগ পেজে এই তথ্য দেখানো হয়।"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  {SITE_FIELDS.map(field => (
                    <label
                      key={field.key}
                      className={`${labelCls} ${field.wide ? 'sm:col-span-2' : ''}`}
                    >
                      {field.label}
                      {field.multiline ? (
                        <textarea
                          rows={3}
                          value={site[field.key]}
                          maxLength={1000}
                          onChange={event =>
                            setSiteField(field.key, event.target.value)
                          }
                          placeholder={field.placeholder}
                          className={inputCls}
                        />
                      ) : (
                        <input
                          type={field.type || 'text'}
                          value={site[field.key]}
                          maxLength={1000}
                          onChange={event =>
                            setSiteField(field.key, event.target.value)
                          }
                          placeholder={field.placeholder}
                          className={inputCls}
                        />
                      )}
                    </label>
                  ))}
                </div>
              </Card>
              <Card
                title="সোশ্যাল লিংক"
                description="ফাঁকা রাখলে সেই আইকন সাইটে দেখাবে না।"
                footer={
                  <SaveButton
                    saving={saving === 'site'}
                    onClick={saveSite}
                    label="Save site & contact"
                  />
                }
              >
                <div className="space-y-4">
                  {SOCIAL_FIELDS.map(field => (
                    <label key={field.key} className={labelCls}>
                      {field.label}
                      <input
                        type={field.notUrl ? 'text' : 'url'}
                        value={site[field.key]}
                        maxLength={1000}
                        onChange={event =>
                          setSiteField(field.key, event.target.value)
                        }
                        placeholder={
                          field.notUrl ? 'যেমন: হিকমা বিডি' : 'https://...'
                        }
                        className={inputCls}
                      />
                    </label>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {tab === 'publicInfo' && (
            apiSettingsLoading ? (
              <p className="py-10 text-center text-sm text-dark-muted">
                Loading public settings...
              </p>
            ) : apiSettingsError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                <span>{apiSettingsError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setApiSettingsLoading(true);
                    setApiSettingsError('');
                    setReloadKey(key => key + 1);
                  }}
                  className="inline-flex items-center gap-1.5 font-semibold"
                >
                  <FiRefreshCw /> Retry loading
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <Card
                  title="Founded year"
                  description="The public years statistic is calculated from this setting. The value shown by public stats may also use a book-based fallback."
                  footer={
                    <SaveButton
                      saving={saving === 'founded_year'}
                      onClick={saveFoundedYear}
                    />
                  }
                >
                  <label className={labelCls}>
                    Year
                    <input
                      type="number"
                      min="1900"
                      max={CURRENT_YEAR}
                      step="1"
                      value={foundedYear}
                      onChange={event => setFoundedYear(event.target.value)}
                      className={inputCls}
                    />
                  </label>
                </Card>

                <Card
                  title="Public contact information"
                  description={`The whole object is replaced when saved. Existing fields and extras are preserved (${Object.keys(contactInfo).length}/30).`}
                  footer={
                    <SaveButton
                      saving={saving === 'contact_info'}
                      onClick={saveContactInfo}
                      label="Save all contact fields"
                    />
                  }
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    {[
                      ...CONTACT_INFO_FIELDS,
                      ...Object.keys(contactInfo)
                        .filter(
                          key =>
                            !CONTACT_INFO_FIELDS.some(
                              field => field.key === key,
                            ),
                        )
                        .map(key => ({ key, label: key })),
                    ].map(field => (
                      <label key={field.key} className={labelCls}>
                        {field.label}
                        <input
                          type={field.type || 'text'}
                          value={
                            contactInfo[field.key] ??
                            CONTACT_INFO_DEFAULTS[field.key] ??
                            ''
                          }
                          maxLength={1000}
                          onChange={event =>
                            setContactInfo(current => ({
                              ...current,
                              [field.key]: event.target.value,
                            }))
                          }
                          className={inputCls}
                        />
                      </label>
                    ))}
                  </div>
                </Card>
              </div>
            )
          )}

          {tab === 'homepage' && (
            <HomepageSections
              sections={homeSections}
              savedSections={savedHome}
              onChange={setHomeSections}
              categories={categories}
              categoryLoadError={categoryLoadError}
              saving={saving === 'homepage'}
              onSave={saveHomeSections}
            />
          )}

          {tab === 'commerce' && (
            <div className="grid gap-5 lg:grid-cols-2">
              <Card
                title="ডেলিভারি চার্জ"
                description="চেকআউটে গ্রাহকের কাছ থেকে নেওয়া ডেলিভারি চার্জ (টাকা)। সার্ভারও অর্ডারের সময় এটাই হিসাব করে।"
                footer={
                  <SaveButton
                    saving={saving === 'charges'}
                    onClick={saveCharges}
                  />
                }
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    ['insideDhaka', 'ঢাকার ভেতরে (৳)'],
                    ['outsideDhaka', 'ঢাকার বাইরে (৳)'],
                  ].map(([key, label]) => (
                    <label key={key} className={labelCls}>
                      {label}
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        value={charges[key]}
                        onChange={event =>
                          setCharges(current => ({
                            ...current,
                            [key]: event.target.value,
                          }))
                        }
                        className={inputCls}
                      />
                    </label>
                  ))}
                </div>
              </Card>
              <Card
                title="লেখকের সর্বনিম্ন উত্তোলন"
                description="লেখক রয়্যালটি থেকে এর কম টাকা তোলার অনুরোধ করতে পারবেন না।"
                footer={
                  <SaveButton
                    saving={saving === 'withdraw'}
                    onClick={saveMinWithdraw}
                  />
                }
              >
                <label className={labelCls}>
                  সর্বনিম্ন পরিমাণ (৳)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={minWithdraw}
                    onChange={event => setMinWithdraw(event.target.value)}
                    className={inputCls}
                  />
                </label>
              </Card>
            </div>
          )}

          {tab === 'terms' && (
            <Card
              title="প্রকাশনা শর্তাবলী"
              description="লেখকরা বই/পাণ্ডুলিপি জমা দেওয়ার আগে এই শর্তগুলো পড়ে সম্মতি দেন। ফাঁকা অংশ শুধু শিরোনাম হিসেবে দেখায়।"
              footer={
                <SaveButton saving={saving === 'terms'} onClick={saveTerms} />
              }
            >
              <div className="space-y-5">
                {TERM_SECTIONS.map((section, index) => (
                  <label key={section.key} className={labelCls}>
                    {index + 1}. {section.title}
                    <textarea
                      rows={5}
                      value={terms[section.key] || ''}
                      onChange={event =>
                        setTerms(current => ({
                          ...current,
                          [section.key]: event.target.value,
                        }))
                      }
                      placeholder="এই অংশের শর্তগুলো লিখুন..."
                      className={inputCls}
                    />
                  </label>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {tab === 'advanced' && <AdvancedSettings />}
    </div>
  );
}

/** Raw key/value editor for settings that have no form above. */
function AdvancedSettings() {
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadSetting = async event => {
    event.preventDefault();
    if (!key.trim()) return;
    setLoading(true);
    try {
      const response = await adminApi.getSetting(key.trim());
      const settingValue = response?.data?.value ?? response?.value ?? '';
      setValue(
        typeof settingValue === 'string'
          ? settingValue
          : JSON.stringify(settingValue, null, 2),
      );
    } catch (error) {
      toast.error(error.message || 'Failed to load setting.');
    } finally {
      setLoading(false);
    }
  };

  const saveSetting = async event => {
    event.preventDefault();
    if (!key.trim()) return;
    setSaving(true);
    try {
      let parsedValue = value;
      try {
        parsedValue = JSON.parse(value);
      } catch {
        // Plain-text settings remain valid API values.
      }
      await adminApi.updateSetting(key.trim(), parsedValue);
      refreshPublicSettings();
      toast.success('Setting saved.');
    } catch (error) {
      toast.error(error.message || 'Failed to save setting.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      title="Advanced (raw JSON)"
      description="Developer-এর জন্য: key দিয়ে যেকোনো setting পড়ুন বা JSON হিসেবে সেভ করুন। উপরের ফর্মে যা আছে সেগুলো সেখান থেকেই বদলানো ভালো।"
    >
      <form onSubmit={loadSetting} className="flex flex-wrap items-end gap-3">
        <label className={`${labelCls} min-w-60 flex-1`}>
          Setting key
          <input
            required
            value={key}
            onChange={event => setKey(event.target.value)}
            className={inputCls}
            placeholder="e.g. site_info"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg border border-dark/15 px-4 py-2 text-sm font-semibold disabled:opacity-50"
        >
          {loading ? 'Loading...' : 'Load setting'}
        </button>
      </form>
      <form onSubmit={saveSetting} className="mt-5 space-y-3">
        <label className={labelCls}>
          Value
          <textarea
            value={value}
            onChange={event => setValue(event.target.value)}
            rows={12}
            className={`${inputCls} font-mono text-xs`}
          />
        </label>
        <button
          type="submit"
          disabled={saving || !key.trim()}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-dark disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save setting'}
        </button>
      </form>
    </Card>
  );
}

export default Settings;
