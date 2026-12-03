'use client'

import { useState } from 'react'
import { FiSave } from 'react-icons/fi'
import Swal from 'sweetalert2'
import AdminDateField from '@/components/admin/AdminDateField'
import InstructorMultiSelect from '@/components/admin/InstructorMultiSelect'
import { parseBdDate, parseBdDateEndOfDay, toBdDateYmd } from '@/lib/bdTime'

type Batch = {
  _id: string
  name: string
  instructor: { _id: string; name: string } | null
  instructors?: { _id: string; name: string }[]
  startDate: string
  endDate: string
  joinOpensAt: string | null
  joinClosesAt: string | null
  students: unknown[]
}

type InstructorOption = { id: string; name: string; email: string }

/**
 * Edits a batch's name, instructors, class dates and join window — the
 * fields that used to be set only when the batch was created.
 *
 * The start date is locked once students have joined: each student's
 * monthly billing dates are copied from it when they enroll, so moving it
 * afterwards would leave them on the old schedule.
 */
export default function BatchDetailsEditor({
  batch,
  instructors,
  user,
  onSaved,
}: {
  batch: Batch
  instructors: InstructorOption[]
  user: { id: string; role: string }
  onSaved: () => void
}) {
  // Main instructor first, then co-instructors (older batches only have one).
  const team = [batch.instructor, ...(batch.instructors ?? [])].filter(
    (person): person is { _id: string; name: string } => Boolean(person),
  )
  const teamNames = Object.fromEntries(team.map((person) => [person._id, person.name]))
  const initial = {
    name: batch.name,
    instructors: [...new Set(team.map((person) => person._id))].join(','),
    startDate: toBdDateYmd(batch.startDate),
    endDate: toBdDateYmd(batch.endDate),
    joinOpens: toBdDateYmd(batch.joinOpensAt),
    joinCloses: toBdDateYmd(batch.joinClosesAt),
  }
  const [form, setForm] = useState(initial)
  const [saving, setSaving] = useState(false)
  const hasStudents = batch.students.length > 0
  const isAdmin = user.role === 'admin'
  const changed = (Object.keys(initial) as (keyof typeof initial)[]).filter(
    (key) => form[key] !== initial[key],
  )

  const instructorIds = form.instructors ? form.instructors.split(',') : []

  const set = (key: keyof typeof initial) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }))

  const warn = (text: string) =>
    Swal.fire({ icon: 'warning', title: 'Check the batch details', text, background: '#ffffff', color: '#1a1a1a' })

  const save = async () => {
    if (!form.name.trim()) return warn('Enter a batch name.')
    if (instructorIds.length === 0) return warn('Add at least one instructor.')
    if (!form.startDate || !form.endDate) return warn('Choose a start date and an end date.')
    if (parseBdDate(form.endDate).getTime() <= parseBdDate(form.startDate).getTime()) {
      return warn('The end date must be after the start date.')
    }
    if (!form.joinOpens || !form.joinCloses) return warn('Choose when joining opens and closes.')
    const joinOpens = parseBdDate(form.joinOpens)
    const joinCloses = parseBdDateEndOfDay(form.joinCloses)
    if (joinOpens.getTime() > joinCloses.getTime()) {
      return warn('Join opens must be on or before join closes.')
    }

    // Send only what changed.
    const body: Record<string, string | string[]> = {}
    if (changed.includes('name')) body.name = form.name.trim()
    if (changed.includes('instructors') && isAdmin) body.instructors = instructorIds
    if (changed.includes('startDate')) body.startDate = form.startDate
    if (changed.includes('endDate')) body.endDate = form.endDate
    if (changed.includes('joinOpens')) body.joinOpensAt = joinOpens.toISOString()
    if (changed.includes('joinCloses')) body.joinClosesAt = joinCloses.toISOString()

    setSaving(true)
    try {
      const res = await fetch(`/api/admin/batches/${batch._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to update batch.')
      Swal.fire({ icon: 'success', title: 'Batch updated', timer: 1200, showConfirmButton: false, background: '#ffffff', color: '#1a1a1a' })
      onSaved()
    } catch (err: any) {
      Swal.fire({ icon: 'error', title: 'Update Failed', text: err.message, background: '#ffffff', color: '#1a1a1a' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className='space-y-4 rounded-lg border border-slate-200 bg-white p-4'>
      <h4 className='text-base font-bold text-slate-800'>Batch details</h4>
      <div className='grid gap-4 sm:grid-cols-2'>
        <label className='grid min-w-0 content-start gap-1.5 text-base font-semibold text-slate-600'>
          Batch name
          <input
            type='text'
            value={form.name}
            onChange={(event) => set('name')(event.target.value)}
            className='rounded-lg border border-slate-200 bg-white p-2.5 text-base font-semibold text-slate-800 outline-none focus:border-[#E61C24]/80'
          />
        </label>
        <div className='grid min-w-0 content-start gap-1.5 text-base font-semibold text-slate-600'>
          Instructors
          <InstructorMultiSelect
            value={instructorIds}
            onChange={(ids) => set('instructors')(ids.join(','))}
            options={instructors}
            user={user}
            extraNames={teamNames}
            disabled={!isAdmin}
          />
          {!isAdmin && <span className='font-normal text-slate-500'>Only an admin can change the instructors.</span>}
        </div>
        <div className='grid min-w-0 content-start gap-1.5'>
          <span className='text-base font-semibold text-slate-600'>Start date</span>
          <AdminDateField value={form.startDate} onChange={set('startDate')} disabled={hasStudents} required />
          {hasStudents && (
            <span className='text-base text-slate-500'>
              Locked because students have joined: their monthly fee dates are based on it. Create a new batch if the start date must change.
            </span>
          )}
        </div>
        <div className='grid min-w-0 content-start gap-1.5'>
          <span className='text-base font-semibold text-slate-600'>End date</span>
          <AdminDateField value={form.endDate} onChange={set('endDate')} required />
        </div>
        <div className='grid min-w-0 content-start gap-1.5'>
          <span className='text-base font-semibold text-slate-600'>Join opens</span>
          <AdminDateField value={form.joinOpens} onChange={set('joinOpens')} required />
        </div>
        <div className='grid min-w-0 content-start gap-1.5'>
          <span className='text-base font-semibold text-slate-600'>Join closes</span>
          <AdminDateField value={form.joinCloses} onChange={set('joinCloses')} required />
          <span className='text-base text-slate-500'>Students can join until the end of this day (Bangladesh time).</span>
        </div>
      </div>
      <div className='flex flex-wrap items-center gap-3'>
        <button
          type='button'
          onClick={save}
          disabled={saving || changed.length === 0}
          className='inline-flex items-center gap-2 rounded-lg bg-[#E61C24] px-4 py-2 text-base font-semibold text-white transition-colors hover:bg-[#c5141b] disabled:cursor-not-allowed disabled:opacity-50'
        >
          <FiSave aria-hidden='true' /> {saving ? 'Saving…' : 'Save batch details'}
        </button>
        {changed.length > 0 && !saving && (
          <button
            type='button'
            onClick={() => setForm(initial)}
            className='rounded-lg border border-slate-200 bg-white px-4 py-2 text-base font-semibold text-slate-600 hover:border-slate-300'
          >
            Undo changes
          </button>
        )}
      </div>
    </div>
  )
}
