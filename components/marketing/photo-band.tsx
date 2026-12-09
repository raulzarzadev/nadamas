import Image from 'next/image'

/**
 * Full-bleed photo that stays fixed behind the page while the band scrolls over it
 * (clip-path + fixed layer: works on iOS, unlike background-attachment: fixed).
 */
export default function PhotoBand({
  src,
  alt,
  title,
  detail,
  align = 'left',
}: {
  src: string
  alt: string
  title: string
  detail?: string
  align?: 'left' | 'right'
}) {
  return (
    <section
      aria-label={alt}
      className="relative isolate overflow-hidden"
      style={{ clipPath: 'inset(0)' }}
    >
      <div aria-hidden="true" className="fixed inset-0 -z-10">
        <Image src={src} alt="" fill sizes="100vw" className="object-cover" />
        <div
          className={`absolute inset-0 ${align === 'left' ? 'bg-[linear-gradient(90deg,rgba(5,24,42,0.78),rgba(5,24,42,0.1)_70%)]' : 'bg-[linear-gradient(270deg,rgba(5,24,42,0.78),rgba(5,24,42,0.1)_70%)]'}`}
        />
      </div>
      <div
        className={`mx-auto flex min-h-[70svh] max-w-[1180px] items-center px-5 py-20 sm:px-8 ${align === 'right' ? 'justify-end text-right' : ''}`}
      >
        <div className="reveal max-w-[22ch]">
          <p
            className="text-3xl font-extrabold leading-tight sm:text-5xl"
            style={{ color: '#fff' }}
          >
            {title}
          </p>
          {detail && <p className="mt-4 text-base text-[#d0e7ef] sm:text-lg">{detail}</p>}
        </div>
      </div>
    </section>
  )
}
