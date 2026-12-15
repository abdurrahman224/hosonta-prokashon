import { useState } from 'react'
import { FiShoppingBag, FiX } from 'react-icons/fi'
import toast from 'react-hot-toast'
import { counterSalesApi } from '../../features/dashboard/counterSales/counterSalesApi'

const inputCls =
  'w-full rounded-lg border border-dark/15 px-3 py-2 text-sm text-dark focus:border-primary focus:outline-none'

export default function AddShopModal({ isOpen, onClose, onCreated, shop = null }) {
  const isEditing = Boolean(shop?.id)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({
    name: shop?.name || shop?.shopName || '',
    shopType: shop?.shopType || shop?.category || 'Wholesale',
    ownerName: shop?.ownerName || shop?.representative || '',
    phone: shop?.phone || '',
    whatsapp: shop?.whatsapp || shop?.altPhone || '',
    district: shop?.district || 'Dhaka',
    area: shop?.area || '',
    address: shop?.address || '',
    commissionRate: shop?.commissionRate ?? shop?.defaultCommission ?? 0,
    // Backend uses UserStatus (ACTIVE | SUSPENDED); the form labels SUSPENDED 'Inactive'.
    status:
      String(shop?.status || 'ACTIVE').toUpperCase() === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
  })

  if (!isOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) {
      toast.error('Shop name is required')
      return
    }
    if (!form.phone.trim()) {
      toast.error('Phone number is required')
      return
    }

    const baseBody = {
      name: form.name.trim(),
      shopType: form.shopType.trim() || 'Wholesale',
      ownerName: form.ownerName.trim() || form.name.trim(),
      phone: form.phone.trim(),
      ...(form.whatsapp.trim() ? { whatsapp: form.whatsapp.trim() } : {}),
      ...(form.district.trim() ? { district: form.district.trim() } : {}),
      ...(form.area.trim() ? { area: form.area.trim() } : {}),
      ...(form.address.trim() ? { address: form.address.trim() } : {}),
      commissionRate:
        form.commissionRate === '' ? 0 : Number(form.commissionRate),
    }

    setSubmitting(true)
    try {
      if (isEditing) {
        const res = await counterSalesApi.updateShop(shop.id, {
          ...baseBody,
          status: form.status === 'INACTIVE' ? 'SUSPENDED' : 'ACTIVE',
        })
        toast.success('Wholesale account updated!')
        onCreated?.(
          res?.data || {
            ...shop,
            ...baseBody,
            status: form.status === 'INACTIVE' ? 'SUSPENDED' : 'ACTIVE',
          },
        )
      } else {
        const res = await counterSalesApi.createShop(baseBody)
        toast.success('Wholesale account added successfully!')
        onCreated?.(res?.data || baseBody)
      }
      onClose()
    } catch (err) {
      toast.error(err?.message || 'Failed to save wholesale account')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="flex max-h-[95vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-dark/10 px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2">
            <FiShoppingBag className="text-lg text-slate-700" />
            <h3 className="font-heading text-base font-bold text-dark sm:text-lg">
              {isEditing ? 'Edit Wholesale' : 'Add Wholesale'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 p-1 text-dark/50 transition hover:text-dark"
            aria-label="Close"
          >
            <FiX size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-dark">
                  Wholesale Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Batighar Bookshop"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-dark">
                  Shop Type
                </label>
                <input
                  type="text"
                  placeholder="e.g. Wholesale, Library"
                  value={form.shopType}
                  onChange={(e) =>
                    setForm({ ...form, shopType: e.target.value })
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-dark">
                  Owner / Representative Name
                </label>
                <input
                  type="text"
                  placeholder="Owner name"
                  value={form.ownerName}
                  onChange={(e) =>
                    setForm({ ...form, ownerName: e.target.value })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-dark">
                  Phone Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="01712345678"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-dark">
                  WhatsApp Number
                </label>
                <input
                  type="text"
                  placeholder="01712345678"
                  value={form.whatsapp}
                  onChange={(e) =>
                    setForm({ ...form, whatsapp: e.target.value })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-dark">
                  District / Region
                </label>
                <select
                  value={form.district}
                  onChange={(e) =>
                    setForm({ ...form, district: e.target.value })
                  }
                  className={inputCls}
                >
                  <option value="Dhaka">Dhaka</option>
                  <option value="Chattogram">Chattogram</option>
                  <option value="Rajshahi">Rajshahi</option>
                  <option value="Sylhet">Sylhet</option>
                  <option value="Khulna">Khulna</option>
                  <option value="Barishal">Barishal</option>
                  <option value="Rangpur">Rangpur</option>
                  <option value="Mymensingh">Mymensingh</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-dark">
                  Area
                </label>
                <input
                  type="text"
                  placeholder="e.g. Banglabazar"
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-dark">
                  Commission Rate (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  placeholder="0"
                  value={form.commissionRate}
                  onChange={(e) =>
                    setForm({ ...form, commissionRate: e.target.value })
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-dark">
                Shop Address
              </label>
              <input
                type="text"
                placeholder="Dhaka, Bangladesh"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className={inputCls}
              />
            </div>

            {isEditing && (
              <div>
                <label className="mb-1 block text-xs font-bold text-dark">
                  Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className={inputCls}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>
            )}
          </div>

          {/* Sticky footer actions */}
          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-dark/10 bg-white p-4 sm:flex-row sm:justify-end sm:px-5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg px-4 py-2.5 text-xs font-semibold text-dark/70 transition hover:bg-dark/5 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-primary px-5 py-2.5 text-xs font-bold text-dark shadow-2xs transition hover:bg-primary-hover disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : isEditing
                  ? 'Save Changes'
                  : 'Save Wholesale'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
