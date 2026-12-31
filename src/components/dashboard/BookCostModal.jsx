import { useEffect, useState } from 'react'
import { FiAlertTriangle, FiPlus, FiX } from 'react-icons/fi'
import toast from 'react-hot-toast'
import UnitCostFields, { useUnitCost } from './UnitCostFields'
import {
  createBookCost,
  createBookCostBreakdown,
  getAllCosts,
} from '../../features/dashboard/admin/costsApi'
import { formatCurrency } from '../../utils/format'

const TABS = [
  { id: 'full', label: 'Full Cost', hint: 'One amount for the whole book.' },
  {
    id: 'separate',
    label: 'Separate Costs',
    hint: 'Fill in only the types you need. They are saved together.',
  },
]

const TYPES = [
  ['PRINTING', 'Printing'],
  ['PAPER', 'Paper'],
  ['BINDING', 'Binding'],
  ['DESIGN', 'Design'],
  ['EDITING', 'Editing'],
  ['TRANSPORT', 'Transport'],
  ['OTHER', 'Other'],
]

const labelCls = 'mb-1 block text-xs font-semibold text-slate-700'
const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-slate-500'

const round2 = value => Math.round(value * 100) / 100
const emptyRow = { perCopy: '', amount: '', vendor: '' }

const rowAmount = (perCopy, copies) => {
  const total = round2(Number(perCopy) * Number(copies))
  return total > 0 ? String(total) : ''
}

/**
 * Adds production costs to a book, either as one full amount or per cost type. Warns when
 * the book already has costs entered the other way.
 */
export default function BookCostModal({
  books,
  initialBookId,
  defaultDate,
  onClose,
  onSaved,
}) {
  const [tab, setTab] = useState('full')
  const [bookId, setBookId] = useState(
    String(initialBookId || books[0]?.id || ''),
  )
  const [date, setDate] = useState(defaultDate)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  // Costs already saved, only for the double-counting warning
  const [savedCosts, setSavedCosts] = useState([])
  useEffect(() => {
    let active = true
    getAllCosts()
      .then(costs => active && setSavedCosts(costs))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  // Full cost
  const [amount, setAmount] = useState('')
  const [vendor, setVendor] = useState('')
  const unitCost = useUnitCost(setAmount)

  // Separate costs
  const [copies, setCopies] = useState('')
  const [rows, setRows] = useState({})
  const rowOf = type => rows[type] || emptyRow
  const patchRow = (type, changes) =>
    setRows(prev => ({
      ...prev,
      [type]: { ...(prev[type] || emptyRow), ...changes },
    }))

  const changeCopies = value => {
    setCopies(value)
    setRows(prev =>
      Object.fromEntries(
        Object.entries(prev).map(([type, row]) => [
          type,
          row.perCopy !== ''
            ? { ...row, amount: rowAmount(row.perCopy, value) }
            : row,
        ]),
      ),
    )
  }

  const total = round2(
    TYPES.reduce((sum, [type]) => sum + (Number(rowOf(type).amount) || 0), 0),
  )

  const bookCosts = savedCosts.filter(
    cost =>
      cost.productionType && String(cost.bookId ?? cost.book?.id) === bookId,
  )
  const hasFull = bookCosts.some(cost => cost.productionType === 'FULL')
  const hasSeparate = bookCosts.some(cost => cost.productionType !== 'FULL')
  let warning = ''
  if (hasFull) {
    warning = 'This book already has a full cost.'
  } else if (tab === 'full' && hasSeparate) {
    warning = 'This book already has separate costs.'
  }

  const saveFull = () => {
    const value = Number(amount)
    if (!(value > 0)) throw new Error('Enter an amount greater than 0.')
    return createBookCost({
      bookId,
      productionType: 'FULL',
      amount: value,
      date,
      title: vendor,
      note: unitCost.withBreakdown(note),
    })
  }

  const saveSeparate = () => {
    const items = TYPES.flatMap(([type, label]) => {
      const row = rowOf(type)
      if (row.amount === '') {
        if (row.perCopy !== '') {
          throw new Error(`${label}: enter the quantity or an amount.`)
        }
        if (row.vendor.trim()) throw new Error(`${label}: enter an amount.`)
        return []
      }
      const value = Number(row.amount)
      if (!(value > 0)) {
        throw new Error(`${label}: enter an amount greater than 0.`)
      }
      const breakdown =
        row.perCopy !== '' ? `${copies} copies × ৳${row.perCopy}` : ''
      return [
        {
          productionType: type,
          amount: value,
          title: row.vendor,
          note: [breakdown, note.trim()].filter(Boolean).join(' · '),
        },
      ]
    })
    if (!items.length) throw new Error('Enter at least one cost.')
    return createBookCostBreakdown({ bookId, date, items })
  }

  const handleSubmit = async event => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      if (!bookId) throw new Error('Select a book.')
      if (!date) throw new Error('Select a date.')
      await (tab === 'full' ? saveFull() : saveSeparate())
      toast.success('Book cost added.')
      onSaved()
    } catch (error) {
      toast.error(error?.message || 'Unable to add book cost.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 px-4"
      onMouseDown={event => event.target === event.currentTarget && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-cost-title"
        className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2
            id="book-cost-title"
            className="font-heading text-base font-bold text-slate-900"
          >
            Add Book Cost
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <FiX size={16} />
          </button>
        </div>

        <div>
          <div
            role="tablist"
            aria-label="How to enter the cost"
            className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1"
          >
            {TABS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`rounded-md px-3 py-2 text-sm font-semibold transition ${
                  tab === id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {TABS.find(({ id }) => id === tab).hint}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={labelCls}>Book *</span>
            <select
              value={bookId}
              onChange={event => setBookId(event.target.value)}
              className={inputCls}
            >
              {!books.length && <option value="">No books available</option>}
              {books.map(book => (
                <option key={book.id} value={book.id}>
                  {book.title}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={labelCls}>Date *</span>
            <input
              type="date"
              value={date}
              onChange={event => setDate(event.target.value)}
              className={inputCls}
            />
          </label>
        </div>

        {warning && (
          <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <FiAlertTriangle size={14} className="mt-0.5 shrink-0" />
            {warning} Check that you are not adding the same cost twice.
          </p>
        )}

        {tab === 'full' ? (
          <div className="space-y-3">
            <UnitCostFields
              unitCost={unitCost}
              labelClassName={labelCls}
              inputClassName={inputCls}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className={labelCls}>Total amount (৳) *</span>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={event => {
                    setAmount(event.target.value)
                    unitCost.reset()
                  }}
                  placeholder="e.g. 50000"
                  className={inputCls}
                />
              </label>
              <label className="block">
                <span className={labelCls}>Vendor / Payee</span>
                <input
                  type="text"
                  maxLength={120}
                  value={vendor}
                  onChange={event => setVendor(event.target.value)}
                  className={inputCls}
                />
              </label>
            </div>
          </div>
        ) : (
          <div>
            <label className="mb-3 block sm:w-1/2 sm:pr-1.5">
              <span className={labelCls}>Quantity (for cost per book)</span>
              <input
                type="number"
                min="0"
                step="1"
                value={copies}
                onChange={event => changeCopies(event.target.value)}
                placeholder="e.g. 100"
                className={inputCls}
              />
            </label>

            <div
              aria-hidden="true"
              className="hidden grid-cols-[88px_1fr_1fr_1.4fr] gap-2 pb-1 text-xs font-semibold text-slate-700 sm:grid"
            >
              <span>Type</span>
              <span>Per book (৳)</span>
              <span>Amount (৳)</span>
              <span>Vendor / Payee</span>
            </div>
            <ul className="divide-y divide-slate-100 sm:divide-y-0">
              {TYPES.map(([type, label]) => {
                const row = rowOf(type)
                return (
                  <li
                    key={type}
                    className="grid grid-cols-2 items-center gap-2 py-2 sm:grid-cols-[88px_1fr_1fr_1.4fr] sm:py-1"
                  >
                    <span className="col-span-2 text-sm font-semibold text-slate-800 sm:col-span-1">
                      {label}
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={row.perCopy}
                      onChange={event =>
                        patchRow(type, {
                          perCopy: event.target.value,
                          amount: rowAmount(event.target.value, copies),
                        })
                      }
                      placeholder="Per book"
                      aria-label={`${label} cost per book`}
                      className={inputCls}
                    />
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={row.amount}
                      onChange={event =>
                        patchRow(type, {
                          amount: event.target.value,
                          perCopy: '',
                        })
                      }
                      placeholder="Amount"
                      aria-label={`${label} amount`}
                      className={inputCls}
                    />
                    <input
                      type="text"
                      maxLength={120}
                      value={row.vendor}
                      onChange={event =>
                        patchRow(type, { vendor: event.target.value })
                      }
                      placeholder="Vendor (optional)"
                      aria-label={`${label} vendor or payee`}
                      className={`${inputCls} col-span-2 sm:col-span-1`}
                    />
                  </li>
                )
              })}
            </ul>
            <p className="mt-2 flex justify-between border-t border-slate-200 pt-3 text-sm font-bold text-slate-900">
              <span>Total</span>
              <span>{formatCurrency(total)}</span>
            </p>
          </div>
        )}

        <label className="block">
          <span className={labelCls}>Note</span>
          <textarea
            rows={2}
            maxLength={1500}
            value={note}
            onChange={event => setNote(event.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-500"
          />
        </label>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark hover:bg-primary-hover disabled:opacity-50"
          >
            <FiPlus size={14} />
            {saving ? 'Saving...' : 'Save Cost'}
          </button>
        </div>
      </form>
    </div>
  )
}
