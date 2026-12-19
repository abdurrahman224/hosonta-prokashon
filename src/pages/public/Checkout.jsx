import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { FiCheck, FiMapPin, FiCreditCard, FiShoppingBag } from 'react-icons/fi'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import PageHeader from '../../components/dashboard/PageHeader'
import { useAuth } from '../../features/auth/useAuth'
import { useCart } from '../../features/cart/useCart'
import { userApi } from '../../features/dashboard/user/userApi'
import { storefrontApi } from '../../features/storefront/storefrontApi'
import { getAccessToken } from '../../services/apiClient'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import { isCustomerRole } from '../../utils/roles'

const paymentOptions = [
  { value: 'cod', label: 'ক্যাশ অন ডেলিভারি' },
  { value: 'bkash', label: 'bKash' },
  { value: 'nagad', label: 'Nagad' },
]

const emptyAddress = {
  fullName: '',
  phone: '',
  division: 'Dhaka',
  district: '',
  upazila: '',
  details: '',
}

function normalizePhone(value) {
  return String(value).replace(/[০-৯]/g, (digit) => '০১২৩৪৫৬৭৮৯'.indexOf(digit))
}

function isBangladeshiPhone(value) {
  return /^(?:\+?88)?01[3-9]\d{8}$/.test(normalizePhone(value).replace(/[\s-]/g, ''))
}

function Checkout() {
  const { currentUser } = useAuth()
  const { items, cartTotal, clearCart } = useCart()
  const navigate = useNavigate()
  const [savedAddresses, setSavedAddresses] = useState([])
  const [addressesLoading, setAddressesLoading] = useState(true)
  const [step, setStep] = useState(1)
  const [selectedAddressId, setSelectedAddressId] = useState('')
  const [address, setAddress] = useState(() => ({
    ...emptyAddress,
    fullName: currentUser?.name || '',
    phone: currentUser?.phone || '',
  }))
  const [orderNote, setOrderNote] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('cod')
  const [payment, setPayment] = useState({ number: '', transactionId: '' })
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deliveryCharges, setDeliveryCharges] = useState(null)
  const [settingsError, setSettingsError] = useState('')

  useEffect(() => {
    let active = true
    storefrontApi
      .getPublicSettings()
      .then((res) => {
        if (!active) return
        const settings = res?.data?.settings || res?.data || {}
        let charges = settings.delivery_charges
        if (typeof charges === 'string') {
          charges = JSON.parse(charges)
        }
        const insideDhaka = Number(charges?.insideDhaka)
        const outsideDhaka = Number(charges?.outsideDhaka)
        if (
          !Number.isFinite(insideDhaka) ||
          insideDhaka < 0 ||
          !Number.isFinite(outsideDhaka) ||
          outsideDhaka < 0
        ) {
          throw new Error('Delivery charges are not configured correctly.')
        }
        setDeliveryCharges({ insideDhaka, outsideDhaka })
      })
      .catch((settingsLoadError) => {
        if (active) {
          setSettingsError(
            settingsLoadError?.message || 'Failed to load delivery charges.',
          )
        }
      })

    if (isCustomerRole(currentUser?.role) && getAccessToken()) {
      userApi
        .getAddresses()
        .then((res) => {
          if (!active) return
          const list = Array.isArray(res?.data) ? res.data : []
          setSavedAddresses(list)
          const defaultAddr = list.find((item) => item.isDefault) || list[0]
          if (defaultAddr?.id) setSelectedAddressId(defaultAddr.id)
        })
        .catch(() => {})
        .finally(() => {
          if (active) setAddressesLoading(false)
        })
    } else {
      setAddressesLoading(false)
    }

    return () => {
      active = false
    }
  }, [currentUser])

  const selectedAddress = savedAddresses.find((item) => item.id === selectedAddressId)
  const shippingAddress = selectedAddress ?? address
  const isInsideDhaka = ['ঢাকা', 'dhaka'].includes(
    shippingAddress.district?.trim().toLowerCase(),
  )
  const deliveryPerParcel = deliveryCharges
    ? isInsideDhaka
      ? deliveryCharges.insideDhaka
      : deliveryCharges.outsideDhaka
    : null
  const fulfillmentTypes = new Set()
  items.forEach((item) => {
    const books =
      item.kind === 'bundle'
        ? (item.bundle?.items || []).map((entry) => entry?.book || entry)
        : [item.book]
    books.forEach((book) => {
      fulfillmentTypes.add(
        book?.availability === 'PRE_ORDER' ? 'PRE_ORDER' : 'STANDARD',
      )
    })
  })
  const fulfillmentCount = fulfillmentTypes.size || 1
  const delivery =
    deliveryPerParcel === null ? null : deliveryPerParcel * fulfillmentCount
  const total = delivery === null ? null : cartTotal + delivery

  const validateAddress = () => {
    const fullName = shippingAddress.fullName || shippingAddress.name || ''
    const phone = shippingAddress.phone || ''
    const division = shippingAddress.division || ''
    const district = shippingAddress.district || ''
    const upazila = shippingAddress.upazila || shippingAddress.thana || ''
    const details = shippingAddress.details || shippingAddress.address || ''
    if (!fullName.trim() || !phone.trim() || !division.trim() || !district.trim() || !upazila.trim() || !details.trim()) {
      return 'ঠিকানার সব তথ্য পূরণ করুন।'
    }
    if (!isBangladeshiPhone(phone)) return 'সঠিক বাংলাদেশি ফোন নম্বর দিন।'
    return ''
  }

  const goPayment = async () => {
    const nextError = validateAddress()
    if (nextError) {
      setError(nextError)
      return
    }

    if (!selectedAddressId) {
      setIsSubmitting(true)
      try {
        const res = await userApi.createAddress({
          fullName: address.fullName.trim(),
          phone: normalizePhone(address.phone).replace(/[\s-]/g, ''),
          division: address.division.trim(),
          district: address.district.trim(),
          upazila: address.upazila.trim(),
          details: address.details.trim(),
          type: 'HOME',
          isDefault: savedAddresses.length === 0,
        })
        if (res?.data?.id) {
          setSavedAddresses((prev) => [res.data, ...prev])
          setSelectedAddressId(res.data.id)
        }
      } catch (err) {
        setError(err?.message || 'ঠিকানা সংরক্ষণ করা যায়নি।')
        setIsSubmitting(false)
        return
      } finally {
        setIsSubmitting(false)
      }
    }

    setError('')
    setStep(2)
  }

  const goReview = () => {
    if (paymentMethod !== 'cod' && (!payment.number.trim() || !payment.transactionId.trim())) {
      setError('পেমেন্ট নম্বর ও ট্রানজ্যাকশন আইডি দিন।')
      return
    }
    setError('')
    setStep(3)
  }

  const submitOrder = async () => {
    if (!deliveryCharges) {
      setError(
        settingsError || 'Delivery charges are unavailable. Please try again later.',
      )
      return
    }
    if (!selectedAddressId) {
      setError('একটি ডেলিভারি ঠিকানা নির্বাচন করুন।')
      setStep(1)
      return
    }
    setIsSubmitting(true)
    setError('')
    try {
      const noteParts = []
      if (orderNote.trim()) noteParts.push(orderNote.trim())
      if (paymentMethod !== 'cod') {
        noteParts.push(
          `Payment: ${paymentMethod.toUpperCase()} (${payment.number.trim()}, TrxID: ${payment.transactionId.trim()})`,
        )
      }
      const res = await userApi.createOrder({
        paymentMethod: paymentMethod.toUpperCase(),
        addressId: selectedAddressId,
        items: items
          .filter((item) => item.kind === 'book')
          .map((item) => ({
          bookId: item.book.id,
          quantity: item.quantity,
        })),
        bundles: items
          .filter((item) => item.kind === 'bundle')
          .map((item) => ({
            bundleId: item.bundle.id,
            quantity: item.quantity,
          })),
        note: noteParts.join(' | '),
      })

      const createdOrder = res?.data || {
        id: res?.data?.id || `ORD-${Date.now()}`,
        total,
      }
      clearCart()
      navigate(`/order-success/${createdOrder.id}`, { state: { order: createdOrder } })
    } catch (err) {
      const msg = err?.message || 'অর্ডার তৈরি করা যায়নি।'
      setError(msg)
      toast.error(msg)
      setIsSubmitting(false)
    }
  }

  if (!items.length) {
    return <Navigate to="/cart" replace />
  }

  // POST /orders is for customers (readers and authors) only on the API.
  if (currentUser && !isCustomerRole(currentUser.role)) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center bg-cream px-5 py-16 text-center">
        <div className="max-w-md">
          <FiShoppingBag className="mx-auto text-5xl text-primary-hover" />
          <h1 className="mt-5 font-heading text-3xl font-bold text-dark">
            কাস্টমার অ্যাকাউন্ট প্রয়োজন
          </h1>
          <p className="mt-3 text-dark-muted">
            অনলাইন অর্ডার শুধু পাঠক বা লেখক অ্যাকাউন্ট থেকে করা যায়। স্টাফ
            অ্যাকাউন্ট থেকে অর্ডার করতে একটি আলাদা কাস্টমার অ্যাকাউন্ট দিয়ে লগইন করুন।
          </p>
          <Link
            to="/cart"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 font-semibold text-dark transition hover:bg-primary-hover"
          >
            কার্টে ফিরুন
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="bg-cream px-5 py-10 md:px-8 md:py-14">
      <div className="mx-auto max-w-7xl">
        <PageHeader title="চেকআউট" description="আপনার অর্ডারের তথ্য নিশ্চিত করুন।" />
        {settingsError && (
          <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {settingsError}
          </p>
        )}
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(20rem,0.7fr)]">
          <section className="rounded-xl bg-white p-5 md:p-7">
            <div className="mb-8 grid grid-cols-3 gap-2">
              {[
                ['ঠিকানা', FiMapPin],
                ['পেমেন্ট', FiCreditCard],
                ['রিভিউ', FiCheck],
              ].map(([label, Icon], index) => (
                <div
                  key={label}
                  className={`border-b-2 pb-3 text-center text-sm font-semibold ${
                    step >= index + 1 ? 'border-primary text-dark' : 'border-dark/10 text-dark-muted'
                  }`}
                >
                  <Icon className="mx-auto mb-1" />
                  {index + 1}. {label}
                </div>
              ))}
            </div>
            {step === 1 && (
              <AddressStep
                addresses={savedAddresses}
                loading={addressesLoading}
                selectedId={selectedAddressId}
                setSelectedId={setSelectedAddressId}
                address={address}
                setAddress={setAddress}
                error={error}
                submitting={isSubmitting}
                onNext={goPayment}
              />
            )}
            {step === 2 && (
              <PaymentStep
                method={paymentMethod}
                setMethod={setPaymentMethod}
                payment={payment}
                setPayment={setPayment}
                orderNote={orderNote}
                setOrderNote={setOrderNote}
                error={error}
                onBack={() => setStep(1)}
                onNext={goReview}
              />
            )}
            {step === 3 && (
              <ReviewStep
                address={shippingAddress}
                method={paymentMethod}
                note={orderNote}
                items={items}
                hasStandardItems={fulfillmentTypes.has('STANDARD')}
                hasPreOrderItems={fulfillmentTypes.has('PRE_ORDER')}
                deliveryPerParcel={deliveryPerParcel}
                error={error}
                onBack={() => setStep(2)}
                onSubmit={submitOrder}
                isSubmitting={isSubmitting}
              />
            )}
          </section>
          <OrderSummary
            subtotal={cartTotal}
            delivery={delivery}
            total={total}
            fulfillmentCount={fulfillmentCount}
          />
        </div>
      </div>
    </main>
  )
}

function AddressStep({
  addresses,
  loading,
  selectedId,
  setSelectedId,
  address,
  setAddress,
  error,
  submitting,
  onNext,
}) {
  return (
    <div>
      <h2 className="font-heading text-2xl font-bold">ডেলিভারি ঠিকানা</h2>
      {loading ? (
        <div className="mt-5 h-20 animate-pulse rounded-lg bg-cream" />
      ) : (
        addresses.length > 0 && (
          <div className="mt-5 space-y-3">
            {addresses.map((item) => (
              <label
                key={item.id}
                className={`flex cursor-pointer gap-3 rounded-lg border p-4 ${
                  selectedId === item.id ? 'border-primary bg-primary/10' : 'border-dark/10 bg-cream'
                }`}
              >
                <input
                  type="radio"
                  checked={selectedId === item.id}
                  onChange={() => setSelectedId(item.id)}
                />
                <span>
                  <strong>{item.fullName || item.name}</strong> — {item.phone}
                  <br />
                  <span className="text-sm text-dark-muted">
                    {[item.details || item.address, item.upazila || item.thana, item.district, item.division]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                </span>
              </label>
            ))}
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-primary-hover">
              <input
                type="radio"
                checked={!selectedId}
                onChange={() => setSelectedId('')}
              />
              নতুন ঠিকানা ব্যবহার করুন
            </label>
          </div>
        )
      )}

      {(!selectedId || addresses.length === 0) && (
        <div className="mt-6 border-t border-dark/10 pt-5">
          <h3 className="font-semibold">নতুন ঠিকানা যোগ করুন</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field
              label="নাম"
              value={address.fullName}
              onChange={(value) => setAddress({ ...address, fullName: value })}
            />
            <Field
              label="ফোন"
              value={address.phone}
              onChange={(value) => setAddress({ ...address, phone: value })}
            />
            <Field
              label="বিভাগ"
              value={address.division}
              onChange={(value) => setAddress({ ...address, division: value })}
            />
            <Field
              label="জেলা"
              value={address.district}
              onChange={(value) => setAddress({ ...address, district: value })}
            />
            <Field
              label="উপজেলা / থানা"
              value={address.upazila}
              onChange={(value) => setAddress({ ...address, upazila: value })}
              className="sm:col-span-2"
            />
            <Field
              label="বিস্তারিত ঠিকানা"
              value={address.details}
              onChange={(value) => setAddress({ ...address, details: value })}
              className="sm:col-span-2"
            />
          </div>
        </div>
      )}

      {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button
        type="button"
        disabled={submitting}
        onClick={onNext}
        className="mt-6 rounded-md bg-primary px-5 py-3 font-semibold disabled:opacity-60"
      >
        {submitting ? 'সংরক্ষণ হচ্ছে...' : 'পেমেন্টে যান'}
      </button>
    </div>
  )
}

function PaymentStep({
  method,
  setMethod,
  payment,
  setPayment,
  orderNote,
  setOrderNote,
  error,
  onBack,
  onNext,
}) {
  return (
    <div>
      <h2 className="font-heading text-2xl font-bold">পেমেন্ট পদ্ধতি</h2>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {paymentOptions.map((option) => (
          <label
            key={option.value}
            className={`cursor-pointer rounded-lg border p-4 ${
              method === option.value ? 'border-primary bg-primary/10' : 'border-dark/10'
            }`}
          >
            <input
              type="radio"
              name="payment"
              value={option.value}
              checked={method === option.value}
              onChange={() => setMethod(option.value)}
              className="mr-2"
            />
            {option.label}
          </label>
        ))}
      </div>
      {method !== 'cod' && (
        <div className="mt-6 rounded-lg bg-cream p-4">
          <p className="font-semibold">{method.toUpperCase()} নম্বর: ০১৭০০-১২৩৪৫৬</p>
          <p className="mt-1 text-sm text-dark-muted">এই নম্বরে টাকা পাঠিয়ে নিচের তথ্য দিন।</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field
              label="যে নম্বর থেকে পাঠিয়েছেন"
              value={payment.number}
              onChange={(value) => setPayment({ ...payment, number: value })}
            />
            <Field
              label="Transaction ID"
              value={payment.transactionId}
              onChange={(value) => setPayment({ ...payment, transactionId: value })}
            />
          </div>
        </div>
      )}
      <div className="mt-5">
        <Field
          label="ডেলিভারি নোট (ঐচ্ছিক)"
          value={orderNote}
          onChange={setOrderNote}
        />
      </div>
      {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={onBack} className="rounded-md border px-5 py-3">
          পেছনে
        </button>
        <button type="button" onClick={onNext} className="rounded-md bg-primary px-5 py-3 font-semibold">
          রিভিউ করুন
        </button>
      </div>
    </div>
  )
}

function ReviewStep({
  address,
  method,
  note,
  items,
  hasStandardItems,
  hasPreOrderItems,
  deliveryPerParcel,
  error,
  onBack,
  onSubmit,
  isSubmitting,
}) {
  return (
    <div>
      <h2 className="font-heading text-2xl font-bold">অর্ডার নিশ্চিত করুন</h2>
      <div className="mt-5 rounded-lg bg-cream p-4 text-sm leading-7">
        <strong>ঠিকানা:</strong> {address.fullName || address.name}, {address.phone}
        <br />
        {[address.details || address.address, address.upazila || address.thana, address.district, address.division]
          .filter(Boolean)
          .join(', ')}
        <br />
        <strong>পেমেন্ট:</strong> {paymentOptions.find((option) => option.value === method)?.label}
        {note?.trim() && (
          <>
            <br />
            <strong>নোট:</strong> {note.trim()}
          </>
        )}
      </div>
      <div className="mt-5 divide-y divide-dark/10 rounded-lg border border-dark/10">
        {items.map((item) => (
          <div key={`${item.kind}-${item.id}`} className="flex justify-between p-3 text-sm">
            <span>
              {item.book.title} × {item.quantity}
              {item.kind === 'book' &&
                item.book.availability === 'PRE_ORDER' && (
                  <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                    প্রি-অর্ডার
                  </span>
                )}
            </span>
            <strong>৳{item.lineTotal}</strong>
          </div>
        ))}
      </div>
      {hasStandardItems && hasPreOrderItems && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>দুটি আলাদা পার্সেলে ডেলিভারি হবে</strong>
          <p className="mt-1">
            সাধারণ বইয়ের পার্সেল এবং প্রি-অর্ডার বইয়ের পার্সেল আলাদা সময়ে পাঠানো হবে।
            প্রতিটি পার্সেলের ডেলিভারি চার্জ ৳{deliveryPerParcel ?? '—'}।
          </p>
        </div>
      )}
      {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={onBack} className="rounded-md border px-5 py-3">
          পেছনে
        </button>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onSubmit}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-3 font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <LoadingSpinner label="অর্ডার তৈরি হচ্ছে..." />
          ) : (
            <>
              <FiShoppingBag /> অর্ডার নিশ্চিত করুন
            </>
          )}
        </button>
      </div>
    </div>
  )
}

function OrderSummary({ subtotal, delivery, total, fulfillmentCount }) {
  return (
    <aside className="h-fit rounded-xl bg-white p-5 shadow-sm lg:sticky lg:top-24 md:p-7">
      <h2 className="font-heading text-2xl font-bold">অর্ডার সারাংশ</h2>
      <div className="mt-6 space-y-3 text-sm">
        <div className="flex justify-between">
          <span>সাবটোটাল</span>
          <span>৳{subtotal}</span>
        </div>
        <div className="flex justify-between">
          <span>ডেলিভারি ({fulfillmentCount}টি পার্সেল)</span>
          <span>{delivery === null ? '—' : `৳${delivery}`}</span>
        </div>
        {fulfillmentCount > 1 && (
          <p className="text-xs text-dark-muted">
            সাধারণ ও প্রি-অর্ডার বই আলাদা পার্সেলে যাবে; প্রতিটি পার্সেলের জন্য চার্জ গণনা করা হয়েছে।
          </p>
        )}
      </div>
      <div className="mt-6 flex justify-between border-t border-dark/10 pt-5 text-lg font-bold">
        <span>মোট</span>
        <span>{total === null ? '—' : `৳${total}`}</span>
      </div>
    </aside>
  )
}

function Field({ label, value, onChange, className = '' }) {
  return (
    <label className={`block text-sm font-semibold ${className}`}>
      {label}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-lg border border-dark/10 bg-cream px-3 py-2.5"
      />
    </label>
  )
}

export default Checkout
