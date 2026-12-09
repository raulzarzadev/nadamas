'use client'

import { useRef, useState } from 'react'
import { FiChevronLeft, FiChevronRight, FiX } from 'react-icons/fi'
import type { SchoolGalleryPhoto } from '@/lib/school-home'
import { SCHOOL_HOME_SECTION_CLASS } from './SchoolEventsList'

const PREVIEW_COUNT = 7

// Bento footprint per preview position (sm+): one hero tile, then a mix of sizes.
const TILE = [
  'sm:col-span-2 sm:row-span-2',
  '',
  'sm:row-span-2',
  '',
  'sm:col-span-2',
  '',
  '',
] as const

export default function SchoolGallery({ photos }: { photos: SchoolGalleryPhoto[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  if (!photos.length) return null
  const visible = expanded ? photos : photos.slice(0, PREVIEW_COUNT)
  const active = activeIndex === null ? null : photos[activeIndex]

  const open = (index: number) => {
    setActiveIndex(index)
    dialogRef.current?.showModal()
  }
  const step = (delta: number) =>
    setActiveIndex((current) =>
      current === null ? current : (current + delta + photos.length) % photos.length
    )

  return (
    <section className={SCHOOL_HOME_SECTION_CLASS} aria-labelledby="school-gallery-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="school-gallery-title" className="text-xl font-extrabold text-(--c-ocean)">
          Galería
        </h2>
        <span className="text-sm text-(--c-text-2)">
          {photos.length} {photos.length === 1 ? 'foto' : 'fotos'}
        </span>
      </div>
      <ul className="-mx-4 mt-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:auto-rows-[10rem] sm:grid-flow-dense sm:grid-cols-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:auto-rows-[12rem]">
        {visible.map((photo, index) => (
          <li
            key={photo.id}
            className={`w-[78%] shrink-0 snap-start sm:w-auto ${expanded ? '' : TILE[index] || ''}`}
          >
            <button
              type="button"
              onClick={() => open(index)}
              aria-label={`Ver foto ${index + 1} de ${photos.length} en grande`}
              className="group block aspect-[4/3] size-full cursor-pointer overflow-hidden rounded-xl bg-(--school-surface) focus-visible:outline-2 focus-visible:outline-offset-2 sm:aspect-auto"
            >
              {/* biome-ignore lint/performance/noImgElement: remote storage gallery photo */}
              <img
                src={photo.url}
                alt=""
                loading="lazy"
                className="size-full object-cover transition duration-500 group-hover:scale-[1.04]"
              />
            </button>
          </li>
        ))}
      </ul>
      {photos.length > PREVIEW_COUNT && !expanded && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="mt-3 inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-(--school-primary) hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Ver todas ({photos.length})
        </button>
      )}
      <dialog
        ref={dialogRef}
        aria-label="Foto de la galería"
        onClose={() => setActiveIndex(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialogRef.current?.close()
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') dialogRef.current?.close()
          if (event.key === 'ArrowRight') step(1)
          if (event.key === 'ArrowLeft') step(-1)
        }}
        className="m-auto max-h-[90vh] max-w-[min(92vw,64rem)] overflow-visible bg-transparent p-0 backdrop:bg-black/85"
      >
        {active && activeIndex !== null && (
          <div className="relative">
            {/* biome-ignore lint/performance/noImgElement: remote storage gallery photo */}
            <img
              src={active.url}
              alt=""
              className="max-h-[85vh] max-w-full rounded-xl object-contain"
            />
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Cerrar foto"
              className="absolute right-2 top-2 grid size-11 cursor-pointer place-items-center rounded-full bg-black/60 text-white hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <FiX aria-hidden="true" />
            </button>
            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label="Foto anterior"
                  className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-black/60 text-white hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <FiChevronLeft aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label="Foto siguiente"
                  className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-black/60 text-white hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <FiChevronRight aria-hidden="true" />
                </button>
                <p className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white">
                  {activeIndex + 1} / {photos.length}
                </p>
              </>
            )}
          </div>
        )}
      </dialog>
    </section>
  )
}
