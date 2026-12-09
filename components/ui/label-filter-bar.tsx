'use client'
import { FiPlus } from 'react-icons/fi'
import { TbTagPlus } from 'react-icons/tb'
import LabelChip, { type ColorLabel } from './label-chip'
export default function LabelFilterBar({
  labels,
  value,
  onChange,
  total,
  counts,
  disabled = false,
  onCreate,
  onEdit,
}: {
  labels: ColorLabel[]
  value: string
  onChange: (id: string) => void
  total: number
  counts: Record<string, number>
  disabled?: boolean
  onCreate?: () => void
  onEdit?: (label: ColorLabel) => void
}) {
  const iconClass =
    'inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-(--c-surface) p-0 text-(--c-ocean) hover:bg-(--c-border) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--c-ocean) disabled:opacity-50'
  // No labels yet: "Todos" means nothing, so only offer creating the first one.
  if (!labels.length) {
    if (!onCreate) return null
    return (
      <section className="flex flex-wrap items-center gap-1.5" aria-label="Etiquetas">
        <button
          type="button"
          disabled={disabled}
          onClick={onCreate}
          className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-dashed border-(--c-text-2) bg-white px-2.5 text-[11px] font-semibold text-(--c-ocean) transition-colors hover:border-(--c-ocean) hover:bg-(--c-surface) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--c-ocean) disabled:opacity-50"
        >
          <TbTagPlus aria-hidden="true" className="size-3.5 shrink-0" /> Agregar etiquetas
        </button>
      </section>
    )
  }
  return (
    <section className="flex flex-wrap items-center gap-1.5" aria-label="Filtrar por etiqueta">
      <button
        type="button"
        aria-pressed={!value}
        disabled={disabled}
        onClick={() => onChange('')}
        className={`inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${!value ? 'border-(--c-ocean) bg-(--c-ocean) text-white' : 'border-(--c-border) bg-white text-(--c-ocean)'}`}
      >
        Todos <span className="text-[10px] tabular-nums opacity-75">({total})</span>
      </button>
      {labels.map((label) => (
        <LabelChip
          key={label.id}
          label={label}
          selected={value === label.id}
          count={counts[label.id] || 0}
          size="filter"
          disabled={disabled}
          onClick={() => onChange(value === label.id ? '' : label.id)}
          onEdit={onEdit && (() => onEdit(label))}
        />
      ))}
      {onCreate && (
        <button
          type="button"
          disabled={disabled}
          onClick={onCreate}
          aria-label="Crear etiqueta"
          title="Crear etiqueta"
          className={iconClass}
        >
          <FiPlus aria-hidden="true" className="size-3.5 shrink-0" />
        </button>
      )}
    </section>
  )
}
