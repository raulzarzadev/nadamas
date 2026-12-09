'use client'

import Sheet from '@/components/ui/sheet'
import PaymentsPanel from './PaymentsPanel'

/**
 * A student's plan details (balance, current plan, payments, history) opened from their
 * row in a students list. Managers can register a payment / assign a plan from "Planes".
 */
export default function StudentPlanSheet({
  endpoint,
  studentId,
  studentName,
  onClose,
  onChanged,
}: {
  endpoint: string
  studentId: string
  studentName: string
  onClose: () => void
  onChanged?: () => void
}) {
  return (
    <Sheet open onClose={onClose} label={`Plan de ${studentName}`} size="lg">
      <div className="grid gap-3">
        <h2 className="text-xl font-bold text-(--c-ocean)">Plan de {studentName}</h2>
        <PaymentsPanel
          endpoint={endpoint}
          initialStudentId={studentId}
          hideTitle
          lockStudent
          onChanged={onChanged}
        />
      </div>
    </Sheet>
  )
}
