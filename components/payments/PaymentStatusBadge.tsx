import type { StudentPaymentStatus } from '@/lib/payments/student-status'

const TONE: Record<StudentPaymentStatus['tone'], string> = {
  none: 'border-(--c-border) bg-white text-(--c-text-2) opacity-60',
  ok: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  warn: 'border-amber-200 bg-amber-50 text-amber-800',
  expired: 'border-rose-200 bg-rose-50 text-rose-800',
}

const BASE =
  'inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full border px-2 text-xs font-bold tabular-nums'

/**
 * "$", "$5", "$ 7d" or "$ -1d" pill next to a student in a list. With `onClick` it is a
 * button that opens the student's plan.
 */
export default function PaymentStatusBadge({
  status,
  onClick,
  studentName,
}: {
  status: StudentPaymentStatus
  onClick?: () => void
  studentName?: string
}) {
  const content = (
    <>
      <span aria-hidden="true">{status.label}</span>
      <span className="sr-only">Pagos: {status.description}</span>
    </>
  )
  if (!onClick)
    return (
      <span title={status.description} className={`${BASE} ${TONE[status.tone]}`}>
        {content}
      </span>
    )
  return (
    <button
      type="button"
      onClick={onClick}
      title={`${status.description} · Ver plan`}
      aria-label={`Ver plan${studentName ? ` de ${studentName}` : ''}: ${status.description}`}
      className={`${BASE} ${TONE[status.tone]} cursor-pointer transition hover:opacity-100 hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--c-aqua-strong)`}
    >
      <span aria-hidden="true">{status.label}</span>
    </button>
  )
}
