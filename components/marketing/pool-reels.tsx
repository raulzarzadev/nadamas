'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'

const REELS = [
  {
    id: 'salida',
    label: 'La salida',
    detail: 'Atardecer en alberca de 50 m.',
    alt: 'Nadador listo en el borde para tirarse a la alberca al atardecer',
  },
  {
    id: 'crol',
    label: 'Series de crol',
    detail: 'Carriles llenos entre semana.',
    alt: 'Nadadores haciendo series de crol en carriles de una alberca descubierta',
  },
  {
    id: 'atardecer',
    label: 'Técnica',
    detail: 'Entreno con luz de tarde.',
    alt: 'Nadadores con gorra amarilla entrenando técnica al caer la tarde',
  },
  {
    id: 'noche',
    label: 'De noche',
    detail: 'El último turno también cuenta.',
    alt: 'Nadador entrenando de noche en alberca iluminada',
  },
] as const

// Muted loop that only loads and plays while on screen; reduced-motion or data-saver
// visitors keep the poster.
function Reel({ reel, motion }: { reel: (typeof REELS)[number]; motion: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const node = ref.current
    if (!motion || !node) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry.isIntersecting)
        if (entry.isIntersecting) node.play().catch(() => {})
        else node.pause()
      },
      { threshold: 0.35 }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [motion])
  return (
    <figure className="relative aspect-[4/5] overflow-hidden rounded-[var(--r-lg)] bg-[#0a2540]">
      <Image
        src={`/images/landing/${reel.id}-poster.webp`}
        alt={reel.alt}
        fill
        sizes="(min-width: 1024px) 280px, (min-width: 640px) 45vw, 72vw"
        className="object-cover"
      />
      {motion && (
        <video
          ref={ref}
          aria-hidden="true"
          tabIndex={-1}
          muted
          loop
          playsInline
          preload={visible ? 'auto' : 'none'}
          poster={`/images/landing/${reel.id}-poster.webp`}
          className="absolute inset-0 size-full object-cover"
        >
          <source src={`/videos/landing/${reel.id}.mp4`} type="video/mp4" />
        </video>
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(0deg,rgba(5,24,42,0.8),transparent_50%)]"
      />
      <figcaption className="absolute inset-x-0 bottom-0 p-4">
        <p className="text-base font-bold" style={{ color: '#fff' }}>
          {reel.label}
        </p>
        <p className="mt-0.5 text-sm text-[#d0e7ef]">{reel.detail}</p>
      </figcaption>
    </figure>
  )
}

export default function PoolReels() {
  const [motion, setMotion] = useState(false)
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      ?.saveData
    setMotion(!reducedMotion && !saveData)
  }, [])
  return (
    <section
      aria-labelledby="reels-title"
      className="overflow-hidden bg-[#05182a] px-5 py-20 sm:px-8 lg:py-24"
    >
      <div className="mx-auto max-w-[1180px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase text-[#9ceaf0]">Un día en la alberca</p>
            <h2
              id="reels-title"
              className="mt-3 max-w-[20ch] text-3xl font-extrabold sm:text-4xl"
              style={{ color: '#fff' }}
            >
              Hecha por nadadores, para la alberca real.
            </h2>
          </div>
          <p className="max-w-sm text-base text-[#d0e7ef]">
            Salidas, series y entrenos nocturnos: nadamas.app acompaña cada turno, del borde al
            registro.
          </p>
        </div>
        <ul className="-mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {REELS.map((reel, index) => (
            <li
              key={reel.id}
              className={`reveal w-[72vw] max-w-[300px] shrink-0 snap-start sm:w-auto sm:max-w-none ${index % 2 ? 'lg:mt-8' : ''}`}
            >
              <Reel reel={reel} motion={motion} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
