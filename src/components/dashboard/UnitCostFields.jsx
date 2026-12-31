import { useState } from 'react'

/**
 * Cost per copy x number of copies. Fills the total amount and keeps the
 * breakdown so it can be saved in the note.
 */
export function useUnitCost(setAmount) {
  const [perCopy, setPerCopy] = useState('')
  const [copies, setCopies] = useState('')

  const update = (nextPerCopy, nextCopies) => {
    setPerCopy(nextPerCopy)
    setCopies(nextCopies)
    const total =
      Math.round(Number(nextPerCopy) * Number(nextCopies) * 100) / 100
    if (total > 0) setAmount(String(total))
  }
  const reset = () => {
    setPerCopy('')
    setCopies('')
  }
  const withBreakdown = note => {
    const text = String(note || '').trim()
    if (!(Number(perCopy) > 0 && Number(copies) > 0)) return text
    return [`${copies} copies × ৳${perCopy}`, text].filter(Boolean).join(' · ')
  }

  return { perCopy, copies, update, reset, withBreakdown }
}

export default function UnitCostFields({ unitCost, labelClassName, inputClassName }) {
  const { perCopy, copies, update } = unitCost
  return (
    <div className="grid grid-cols-2 gap-3">
      <label className="block">
        <span className={labelClassName}>Cost per book (৳)</span>
        <input
          type="number"
          min="0"
          step="any"
          value={perCopy}
          onChange={e => update(e.target.value, copies)}
          placeholder="e.g. 5"
          className={inputClassName}
        />
      </label>
      <label className="block">
        <span className={labelClassName}>Quantity</span>
        <input
          type="number"
          min="0"
          step="1"
          value={copies}
          onChange={e => update(perCopy, e.target.value)}
          placeholder="e.g. 100"
          className={inputClassName}
        />
      </label>
    </div>
  )
}
