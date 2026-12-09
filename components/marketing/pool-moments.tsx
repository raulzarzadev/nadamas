import Image from 'next/image'

// Bento mosaic: 4 columns on desktop, 2 on mobile. `span` sets the tile's footprint.
const MOMENTS = [
  {
    src: '/images/landing/palmeras-atardecer.webp',
    alt: 'Alberca descubierta con palmeras bajo un atardecer naranja y morado',
    label: 'Al atardecer',
    detail: 'El turno favorito de muchos.',
    span: 'col-span-2 row-span-2',
    sizes: '(min-width: 1024px) 590px, 92vw',
  },
  {
    src: '/images/landing/alberca-manana.webp',
    alt: 'Alberca de 50 metros con carriles y palmeras bajo un cielo despejado',
    label: 'Temprano',
    detail: 'Antes de la escuela o el trabajo.',
    span: 'row-span-2',
    sizes: '(min-width: 1024px) 290px, 46vw',
  },
  {
    src: '/images/landing/alberca-anochecer.webp',
    alt: 'Alberca vacía con carriles al anochecer, cielo azul y palmeras',
    span: '',
    sizes: '(min-width: 1024px) 290px, 46vw',
  },
  {
    src: '/images/landing/palmeras-noche.webp',
    alt: 'Palmeras reflejadas en la alberca al caer la noche',
    span: 'row-span-2',
    sizes: '(min-width: 1024px) 290px, 46vw',
  },
  {
    src: '/images/landing/alberca-grupo.webp',
    alt: 'Grupo de niños de una clase de natación sonriendo desde la orilla de la alberca',
    label: 'En grupo',
    detail: 'Clases grupales con cupos a la vista.',
    span: 'col-span-2',
    position: 'object-[center_70%]',
    sizes: '(min-width: 1024px) 590px, 92vw',
  },
  {
    src: '/images/landing/playa-amanecer.webp',
    alt: 'Playa al amanecer con el sol saliendo sobre el mar en calma',
    label: 'Aguas abiertas',
    detail: 'También fuera de la alberca.',
    span: 'row-span-2',
    sizes: '(min-width: 1024px) 290px, 46vw',
  },
  {
    src: '/images/landing/nadadores-atardecer.webp',
    alt: 'Nadadores entrenando en una alberca con palmeras al atardecer',
    span: 'col-span-2',
    sizes: '(min-width: 1024px) 590px, 92vw',
  },
  {
    src: '/images/landing/alberca-noche.webp',
    alt: 'Nadadores entrenando de noche en una alberca iluminada',
    label: 'De noche',
    detail: 'Entrenos registrados al salir del agua.',
    span: '',
    sizes: '(min-width: 1024px) 290px, 46vw',
  },
] as const

export default function PoolMoments() {
  return (
    <section
      aria-labelledby="momentos-title"
      className="overflow-hidden bg-(--c-ocean) px-5 py-20 sm:px-8 lg:py-24"
    >
      <div className="mx-auto max-w-[1180px]">
        <p className="text-sm font-bold uppercase text-[#9ceaf0]">En la alberca</p>
        <h2
          id="momentos-title"
          className="mt-3 max-w-[18ch] text-3xl font-extrabold sm:text-4xl"
          style={{ color: '#fff' }}
        >
          Del amanecer a la noche, cada horario cuenta.
        </h2>

        <ul className="mt-12 grid auto-rows-[9.5rem] grid-flow-dense grid-cols-2 gap-3 sm:auto-rows-[12rem] lg:grid-cols-4 lg:gap-4">
          {MOMENTS.map((moment) => (
            <li key={moment.src} className={`reveal ${moment.span}`}>
              <figure className="relative size-full overflow-hidden rounded-[var(--r-lg)]">
                <Image
                  src={moment.src}
                  alt={moment.alt}
                  fill
                  sizes={moment.sizes}
                  className={`object-cover transition-transform duration-700 hover:scale-[1.03] ${'position' in moment ? moment.position : ''}`}
                />
                {'label' in moment && (
                  <>
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-[linear-gradient(0deg,rgba(5,24,42,0.78),transparent_55%)]"
                    />
                    <figcaption className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                      <p className="text-base font-bold sm:text-lg" style={{ color: '#fff' }}>
                        {moment.label}
                      </p>
                      <p className="mt-1 hidden text-sm text-[#d0e7ef] sm:block">{moment.detail}</p>
                    </figcaption>
                  </>
                )}
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
