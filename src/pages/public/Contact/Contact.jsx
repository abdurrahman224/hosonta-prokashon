import { useState } from 'react';
import {
  FiGlobe,
  FiMail,
  FiMapPin,
  FiPhone,
  FiSend,
} from 'react-icons/fi';
import { FaFacebookF, FaInstagram, FaWhatsapp, FaYoutube } from 'react-icons/fa';
import toast from 'react-hot-toast';
import ImoIcon from '../../../components/common/ImoIcon';
import { storefrontApi } from '../../../features/storefront/storefrontApi';
import { IMO_URL, useSiteInfo, whatsappLink } from '../../../hooks/usePublicSettings';

const initialForm = { name: '', email: '', subject: '', message: '', website: '' };

function Contact() {
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Contact details come from Admin → Settings → Site & Contact.
  const site = useSiteInfo();
  const socials = [
    { href: site.facebook, icon: <FaFacebookF />, label: 'ফেসবুক', brandClass: 'text-[#1877F2]' },
    { href: site.instagram, icon: <FaInstagram />, label: 'ইনস্টাগ্রাম', brandClass: 'text-[#E4405F]' },
    { href: site.youtube, icon: <FaYoutube />, label: 'ইউটিউব', brandClass: 'text-[#FF0000]' },
    { href: whatsappLink(site.whatsapp), icon: <FaWhatsapp />, label: 'WhatsApp', brandClass: 'text-[#25D366]' },
    { href: IMO_URL, icon: <ImoIcon />, label: 'imo', brandClass: 'text-[#0099FF]' },
    ...(site.website
      ? [{ href: site.website, icon: <FiGlobe />, label: site.websiteLabel || 'ওয়েবসাইট', brandClass: 'text-dark' }]
      : []),
  ];

  const handleChange = event => {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
    setErrors(current => ({ ...current, [name]: '' }));
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'আপনার নাম লিখুন।';
    if (!form.email.trim()) {
      nextErrors.email = 'আপনার ইমেইল লিখুন।';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      nextErrors.email = 'সঠিক ইমেইল ঠিকানা লিখুন।';
    }
    if (!form.subject.trim()) nextErrors.subject = 'বিষয় লিখুন।';
    if (!form.message.trim()) nextErrors.message = 'আপনার বার্তা লিখুন।';
    if (form.website.trim()) {
      try {
        new URL(form.website.trim());
      } catch {
        nextErrors.website = 'সঠিক ওয়েবসাইট URL দিন (যেমন: https://example.com)।';
      }
    }
    return nextErrors;
  };

  const handleSubmit = async event => {
    event.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      await storefrontApi.submitContact(form);
      toast.success('আপনার বার্তা সফলভাবে পাঠানো হয়েছে।');
      setForm(initialForm);
      setErrors({});
    } catch (err) {
      toast.error(err?.message || 'বার্তা পাঠানো যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-cream">
      {/* Header */}
      <section className="bg-dark px-4 py-6 text-white md:px-8 md:py-8">
        <div className="mx-auto max-w-6xl">
          <p className="font-heading text-xs font-semibold tracking-wide text-primary">
            হসন্ত প্রকাশনী
          </p>
          <h1 className="mt-1.5 font-heading text-sm font-bold md:text-base">
            যোগাযোগ করুন
          </h1>
          <p className="mt-2 max-w-xl text-xs text-white/65 md:text-base">
            আপনার প্রশ্ন, মতামত বা পাণ্ডুলিপি নিয়ে আমাদের লিখুন।
          </p>
        </div>
      </section>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-8 md:px-8 md:py-10 lg:grid-cols-[1.25fr_1fr]">
        {/* Form */}
        <section className="rounded-lg border border-dark/10 bg-white p-3.5 md:p-4">
          <h2 className="font-heading text-base font-bold text-dark md:text-xl">
            বার্তা পাঠান
          </h2>
          <p className="mt-1 text-xs md:text-sm ">
            ফর্মটি পূরণ করুন, আমরা শীঘ্রই যোগাযোগ করব।
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-2.5">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <FormField
                label="আপনার নাম"
                name="name"
                value={form.name}
                error={errors.name}
                onChange={handleChange}
                placeholder="নাম লিখুন"
              />
              <FormField
                label="ইমেইল"
                name="email"
                type="email"
                value={form.email}
                error={errors.email}
                onChange={handleChange}
                placeholder="example@email.com"
              />
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <FormField
                label="বিষয়"
                name="subject"
                value={form.subject}
                error={errors.subject}
                onChange={handleChange}
                placeholder="কী বিষয়ে লিখছেন?"
              />
              <FormField
                label="ওয়েবসাইট (ঐচ্ছিক)"
                name="website"
                type="url"
                value={form.website}
                error={errors.website}
                onChange={handleChange}
                placeholder="https://example.com"
              />
            </div>
            <FormField
              label="বার্তা"
              name="message"
              value={form.message}
              error={errors.message}
              onChange={handleChange}
              placeholder="আপনার বার্তা লিখুন..."
              textarea
            />
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-md bg-dark px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-dark-gray focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              <FiSend className="text-base" />{' '}
              {isSubmitting ? 'পাঠানো হচ্ছে...' : 'বার্তা পাঠান'}
            </button>
          </form>
        </section>

        {/* Contact info */}
        <aside className="space-y-4">
          <div className="rounded-lg border border-dark/10 bg-white p-3.5 md:p-4">
            <h2 className="font-heading text-base font-bold text-dark md:text-xl">
              যোগাযোগের তথ্য
            </h2>

            <ul className="mt-4 divide-y divide-dark/10">
              {site.whatsapp && (
                <InfoRow
                  icon={<FaWhatsapp />}
                  iconClass="bg-[#25D366]/10 text-[#25D366]"
                  text={site.whatsapp}
                  href={whatsappLink(site.whatsapp)}
                />
              )}
              <InfoRow
                icon={<ImoIcon />}
                iconClass="bg-[#0099FF]/10 text-[#0099FF]"
                text="imo-তে চ্যাট করুন"
                href={IMO_URL}
              />
              {site.phone && (
                <InfoRow
                  icon={<FiPhone />}
                  text={site.phone}
                  href={`tel:${site.phone.replace(/[^\d+]/g, '')}`}
                />
              )}
              {site.email && (
                <InfoRow
                  icon={<FiMail />}
                  text={site.email}
                  href={`mailto:${site.email}`}
                />
              )}
              {site.address && <InfoRow icon={<FiMapPin />} text={site.address} />}
            </ul>

            {socials.length > 0 && (
              <div className="mt-4 flex items-center gap-2.5 border-t border-dark/10 pt-4">
                {socials.map(item => (
                  <SocialLink
                    key={item.label}
                    href={item.href}
                    icon={item.icon}
                    label={item.label}
                  />
                ))}
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}

function InfoRow({ icon, iconClass = 'bg-primary text-dark', text, href }) {
  const content = (
    <>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-lg ${iconClass}`}>
        {icon}
      </span>
      <p className="min-w-0 break-words text-sm font-medium text-dark">
        {text}
      </p>
    </>
  );

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-3 transition hover:opacity-80"
        >
          {content}
        </a>
      ) : (
        <div className="flex items-center gap-3">{content}</div>
      )}
    </li>
  );
}

function SocialLink({ href, icon, label, brandClass = 'text-dark' }) {
  const className =
    `flex h-9 w-9 items-center justify-center rounded-md border border-dark/10 bg-cream text-lg transition hover:border-current hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${brandClass}`;

  if (!href) {
    return (
      <span
        role="img"
        aria-label={`${label} লিংক সেট করা নেই`}
        title={`${label} লিংক সেট করা নেই`}
        className={className}
      >
        {icon}
      </span>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      title={label}
      className={className}
    >
      {icon}
    </a>
  );
}

function FormField({
  label,
  name,
  value,
  error,
  onChange,
  placeholder,
  type = 'text',
  textarea = false,
}) {
  const Component = textarea ? 'textarea' : 'input';

  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-dark">
        {label}
      </span>
      <Component
        type={textarea ? undefined : type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        rows={textarea ? 4 : undefined}
        className={`w-full rounded-md border bg-cream px-3 py-2 text-sm text-dark outline-none transition focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0 ${
          error
            ? 'border-red-500 focus:border-red-500'
            : 'border-dark/10 focus:border-primary'
        }`}
      />
      {error && (
        <span className="mt-1 block text-xs text-red-600">{error}</span>
      )}
    </label>
  );
}

export default Contact;
