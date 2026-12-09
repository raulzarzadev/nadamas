'use client'

import Link from 'next/link'
import { FaPersonSwimming } from 'react-icons/fa6'
import { FiArrowRight } from 'react-icons/fi'
import { GiWhistle } from 'react-icons/gi'
import { LuUsersRound } from 'react-icons/lu'
import { useRole } from '@/context/RoleContext'
import { useUser } from '@/context/UserContext'
import { destinationForRole } from '@/lib/role-destination'

const MODES = [
  {
    role: 'athlete',
    label: 'Modo atleta',
    icon: FaPersonSwimming,
    description: 'Reserva clases y consulta tu progreso.',
  },
  {
    role: 'coach',
    label: 'Modo entrenador',
    icon: GiWhistle,
    description: 'Organiza tus horarios y sigue el avance de tus alumnos.',
  },
  {
    role: 'school',
    label: 'Modo Club',
    icon: LuUsersRound,
    description: 'Coordina entrenadores, clases y pagos de tu club.',
  },
] as const

export default function HomeModeLinks() {
  const { user } = useUser()
  const { roles, setActiveRole } = useRole()

  return (
    <nav aria-label="Elegir modo" className="mt-7 grid gap-3 sm:grid-cols-3">
      {MODES.map(({ role, label, icon: Icon, description }) => {
        const needsActivation = role === 'coach' && !roles.coach
        return (
          <Link
            key={role}
            href={needsActivation ? '/coach/activate' : destinationForRole(role)}
            onClick={() => {
              if (user && !needsActivation) setActiveRole(role, { navigate: false })
            }}
            className="group flex flex-col gap-2 rounded-2xl bg-white px-4 py-3 text-left text-(--c-ocean) transition-colors hover:bg-cyan-50 focus-visible:bg-cyan-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <span className="flex items-center gap-2 text-sm font-bold">
              <Icon aria-hidden="true" className="size-5 shrink-0" />
              {label}
              <FiArrowRight
                aria-hidden="true"
                className="ml-auto shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1 motion-safe:group-focus-visible:translate-x-1"
              />
            </span>
            <span className="text-sm leading-snug text-slate-600">{description}</span>
          </Link>
        )
      })}
    </nav>
  )
}
