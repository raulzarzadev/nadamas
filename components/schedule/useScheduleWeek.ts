'use client'

import { useMemo, useState } from 'react'
import { addDays } from '@/lib/coach-offerings'

export function useScheduleWeek(selectedDate: string) {
  const [firstWeekday] = useState(() => new Date(`${selectedDate}T12:00:00`).getDay())
  const selected = new Date(`${selectedDate}T12:00:00`)
  const offset = (selected.getDay() - firstWeekday + 7) % 7
  const start = addDays(selected, -offset).getTime()
  return useMemo(
    () => Array.from({ length: 7 }, (_, index) => addDays(new Date(start), index)),
    [start]
  )
}
