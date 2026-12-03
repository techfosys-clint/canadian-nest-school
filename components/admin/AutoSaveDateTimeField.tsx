'use client'

import { useState } from 'react'
import AdminDateTimeField from '@/components/admin/AdminDateTimeField'

/**
 * A date-time picker that saves each change straight away (for settings
 * edited in place, like a batch's first class). It keeps the picked value
 * on screen while the save and reload happen.
 */
export default function AutoSaveDateTimeField({
  initialValue,
  onSave,
}: {
  /** `YYYY-MM-DDTHH:mm` in Bangladesh time, or '' when not set. */
  initialValue: string
  onSave: (value: string) => void
}) {
  const [value, setValue] = useState(initialValue)
  return (
    <AdminDateTimeField
      value={value}
      allowClear
      onChange={(next) => {
        setValue(next)
        if (next !== value) onSave(next)
      }}
    />
  )
}
