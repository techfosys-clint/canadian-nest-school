'use client'

import { useState } from 'react'
import { FiX } from 'react-icons/fi'

type InstructorOption = { id: string; name: string; email?: string }

/**
 * Pick one or more instructors (select + Add, shown as removable chips).
 * The first chip is the main instructor. Same look as the course
 * "Lead Mentor(s)" picker.
 */
export default function InstructorMultiSelect({
  value,
  onChange,
  options,
  user,
  extraNames = {},
  disabled = false,
}: {
  value: string[]
  onChange: (ids: string[]) => void
  options: InstructorOption[]
  user: { id: string; role: string }
  /** Names for ids not in `options` (e.g. an instructor already on the batch). */
  extraNames?: Record<string, string>
  disabled?: boolean
}) {
  const [picked, setPicked] = useState('')
  const myselfLabel = `Myself (${user.role})`
  const nameOf = (id: string) =>
    id === user.id
      ? myselfLabel
      : options.find((o) => o.id === id)?.name || extraNames[id] || 'Unknown instructor'

  const add = () => {
    if (!picked || value.includes(picked)) return
    onChange([...value, picked])
    setPicked('')
  }

  return (
    <div className='grid w-full min-w-0 gap-2'>
      {!disabled && (
        <div className='flex min-w-0 gap-2'>
          <select
            value={picked}
            onChange={(event) => setPicked(event.target.value)}
            aria-label='Choose an instructor to add'
            className='w-0 min-w-0 flex-1 cursor-pointer rounded-lg border border-slate-200 bg-white p-2.5 text-base font-semibold text-slate-800 outline-none'
          >
            <option value=''>-- Select Instructor --</option>
            <option value={user.id} disabled={value.includes(user.id)}>
              {myselfLabel}
            </option>
            {options
              .filter((o) => o.id !== user.id)
              .map((o) => (
                <option key={o.id} value={o.id} disabled={value.includes(o.id)}>
                  {o.name}
                  {o.email ? ` (${o.email})` : ''}
                </option>
              ))}
          </select>
          <button
            type='button'
            onClick={add}
            disabled={!picked}
            className='shrink-0 rounded-lg bg-[#E61C24] px-4 text-base font-semibold text-white transition-colors hover:bg-[#c5141b] disabled:cursor-not-allowed disabled:opacity-50'
          >
            Add
          </button>
        </div>
      )}
      {value.length > 0 ? (
        <div className='flex flex-wrap gap-2'>
          {value.map((id, index) => (
            <span
              key={id}
              className='flex items-center gap-2 rounded-full border border-slate-200 bg-slate-100 px-3 py-1.5 text-base font-semibold text-slate-700'
            >
              {nameOf(id)}
              {index === 0 && value.length > 1 && (
                <span className='font-normal text-slate-500'>(main)</span>
              )}
              {!disabled && (
                <button
                  type='button'
                  aria-label={`Remove ${nameOf(id)}`}
                  onClick={() => onChange(value.filter((other) => other !== id))}
                  className='text-slate-400 transition-colors hover:text-[#E61C24]'
                >
                  <FiX className='h-4 w-4' />
                </button>
              )}
            </span>
          ))}
        </div>
      ) : (
        <span className='text-base text-slate-500'>No instructor added yet.</span>
      )}
    </div>
  )
}
