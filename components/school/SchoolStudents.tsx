'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { type ReactNode, useEffect, useState } from 'react'
import { FiMail, FiPlus, FiSearch, FiShare2, FiUsers } from 'react-icons/fi'
import StudentLabels from '@/components/coach/StudentLabels'
import StudentLabelTools, { type LabelList } from '@/components/coach/StudentLabelTools'
import StudentProfileModal from '@/components/coach/StudentProfileModal'
import { PENDING_REQUESTS_UPDATED } from '@/components/notifications/usePendingSchoolRequests'
import PersonFields from '@/components/profile/PersonFields'
import PlanLimitNotice, { planLimitMessageOf } from '@/components/subscriptions/PlanLimitNotice'
import ExistingEntityMatches from '@/components/ui/existing-entity-matches'
import ProfileLoadingSkeleton from '@/components/ui/profile-loading-skeleton'
import Sheet from '@/components/ui/sheet'
import StudentListRow from '@/components/ui/student-list-row'
import { useSchoolTerminology } from '@/context/SchoolTerminologyContext'
import type { AdditionalProfile } from '@/lib/additional-profile'
import { getAuthed, getCachedAuthedData, postAuthed } from '@/lib/client/authed-api'
import { copyTextToClipboard } from '@/lib/client/copy-to-clipboard'
import { getShareablePublicSchoolUrl } from '@/lib/client/school-public-url'
import { entityNameMatches, normalizeEntitySearch } from '@/lib/entity-matching'
import {
  capitalizeSchoolTerm,
  type SchoolGender,
  type SchoolInvitation,
  type SchoolStudent,
  schoolMembershipHasRole,
} from '@/lib/school'
import { reportInternalError } from '@/lib/user-facing-error'
import SchoolAccessRequests from './SchoolAccessRequests'
import SchoolAttendanceReport from './SchoolAttendanceReport'
import SchoolNoSelection from './SchoolNoSelection'
import SchoolSelector from './SchoolSelector'
import SchoolStudentHistory from './SchoolStudentHistory'
import SchoolStudentsTable from './SchoolStudentsTable'
import { useSchoolSelection } from './useSchoolSelection'

export default function SchoolStudents() {
  const { schools, selected, selectedId, status: schoolStatus, selectSchool } = useSchoolSelection()
  const terminology = useSchoolTerminology()
  const [labelData, setLabelData] = useState<LabelList>({ labels: [], assignments: {} })
  const [labelFilter, setLabelFilter] = useState<string[] | null>(null)
  const [studentQuery, setStudentQuery] = useState('')
  // Opened from the bell / Notificaciones ("Solicitudes pendientes" → ?access=1).
  const searchParams = useSearchParams()
  const [labelRevision, setLabelRevision] = useState(0)
  const [students, setStudents] = useState<SchoolStudent[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<string | null>(null)
  // Pending access requests are reviewed at the top of the "Agregar" sheet.
  const [showStudent, setShowStudent] = useState(() => searchParams.has('access'))
  useEffect(() => {
    if (searchParams.has('access')) setShowStudent(true)
  }, [searchParams])
  const [studentInviteMode, setStudentInviteMode] = useState(false)
  const [inviteLinkStatus, setInviteLinkStatus] = useState<'idle' | 'copied' | 'error'>('idle')
  const [historyStudent, setHistoryStudent] = useState<SchoolStudent | null>(null)

  useEffect(() => {
    if (!selectedId) return
    let active = true
    const studentsPath = `/api/schools/${selectedId}/students?includeAgendaStudents=true`
    const cachedStudents = getCachedAuthedData<{ students?: SchoolStudent[] }>(studentsPath)
    setHistoryStudent(null)
    setLabelData({ labels: [], assignments: {} })
    setLabelFilter(null)
    setMessage(null)
    setStudents(cachedStudents?.students || [])
    setLoading(!cachedStudents)

    getAuthed(studentsPath)
      .then((response) => response.json() as Promise<{ students?: SchoolStudent[] }>)
      .then((payload) => {
        if (active) setStudents(payload.students || [])
      })
      .catch(() => {
        if (active)
          setMessage(
            `No se pudieron cargar ${terminology.schoolId ? terminology.participantPlural : 'los alumnos'}.`
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [selectedId, terminology.participantPlural, terminology.schoolId])

  // Only show "Solicitudes de acceso" when there is something to review.
  const [pendingAccessCount, setPendingAccessCount] = useState(0)
  const canReviewAccess = schoolMembershipHasRole(selected?.membership, 'director')
  useEffect(() => {
    setPendingAccessCount(0)
    if (!selectedId || !canReviewAccess) return
    let active = true
    const load = () =>
      getAuthed(`/api/schools/${encodeURIComponent(selectedId)}/access-requests?review=true`)
        .then((res) => res.json() as Promise<{ requests?: unknown[] }>)
        .then((data) => {
          if (active) setPendingAccessCount((data.requests || []).length)
        })
        .catch(() => {
          if (active) setPendingAccessCount(0)
        })
    void load()
    window.addEventListener(PENDING_REQUESTS_UPDATED, load)
    return () => {
      active = false
      window.removeEventListener(PENDING_REQUESTS_UPDATED, load)
    }
  }, [selectedId, canReviewAccess])

  if (schoolStatus === 'loading') return <ProfileLoadingSkeleton />
  if (schoolStatus === 'error')
    return <p className="text-sm text-(--c-error,#b91c1c)">No pudimos cargar tus escuelas.</p>
  if (!selected) return <SchoolNoSelection />
  const activeSchool = selected
  const isDirector = schoolMembershipHasRole(selected.membership, 'director')
  const canAssignClasses = isDirector || schoolMembershipHasRole(selected.membership, 'teacher')
  const isStudentAccount = schoolMembershipHasRole(selected.membership, 'student')
  const showRosterTools = !isDirector || students.length > 0
  const accessBadge = isDirector && pendingAccessCount > 0 && (
    <span className="ml-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-(--c-error,#b91c1c) px-1.5 text-[10px] leading-5 font-bold text-white">
      {pendingAccessCount}
      <span className="sr-only">
        {pendingAccessCount === 1
          ? ' solicitud de acceso pendiente'
          : ' solicitudes de acceso pendientes'}
      </span>
    </span>
  )
  const participantSingular = terminology.schoolId ? terminology.participantSingular : 'alumno'
  const participantPlural = terminology.schoolId ? terminology.participantPlural : 'alumnos'

  async function copyInvitationLink() {
    try {
      await copyTextToClipboard(`${getShareablePublicSchoolUrl(activeSchool.school.slug)}?join=1`)
      setInviteLinkStatus('copied')
    } catch (error) {
      reportInternalError('SCHOOL_STUDENT_INVITE_LINK_COPY', error)
      setInviteLinkStatus('error')
    }
  }

  function openStudentForm(inviteByEmail = false) {
    setStudentInviteMode(inviteByEmail)
    setShowStudent(true)
  }

  return (
    <section className="flex flex-col gap-5">
      <h1 className="sr-only">{capitalizeSchoolTerm(participantPlural)}</h1>
      <SchoolSelector schools={schools} selectedId={selected.school.id} onChange={selectSchool} />
      {showRosterTools && (
        <div className="grid gap-2">
          {(canAssignClasses || isStudentAccount) && (
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {canAssignClasses && (
                <SchoolAttendanceReport schoolId={activeSchool.school.id} subtle />
              )}
              <button
                type="button"
                onClick={() => openStudentForm()}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-(--c-border) bg-white px-3 text-xs font-semibold text-(--c-ocean) transition-colors hover:bg-(--c-surface) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--c-aqua-strong)"
              >
                <FiPlus aria-hidden="true" />{' '}
                {canAssignClasses ? `Agregar ${participantSingular}` : 'Agregar Adicional'}
                {accessBadge}
              </button>
            </div>
          )}
          <label className="relative min-w-0">
            <span className="sr-only">Buscar por nombre o correo</span>
            <FiSearch
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-(--c-text-2)"
            />
            <input
              type="search"
              value={studentQuery}
              onChange={(event) => setStudentQuery(event.target.value)}
              placeholder={`Buscar ${participantSingular}`}
              className="min-h-11 w-full rounded-full border border-(--c-border) bg-white pr-3 pl-10 text-sm"
            />
          </label>
          {canAssignClasses && (
            <StudentLabelTools
              key={`student-labels:${activeSchool.school.id}`}
              className=""
              schoolId={activeSchool.school.id}
              students={students.map((student) => ({ id: student.id, name: student.name }))}
              revision={labelRevision}
              onFilter={setLabelFilter}
              onData={setLabelData}
              onUpdated={() => setLabelRevision((current) => current + 1)}
            />
          )}
        </div>
      )}
      {message && (
        <p className="rounded-[var(--r-sm)] bg-(--c-surface) p-3 text-sm text-(--c-text-2)">
          {message}
        </p>
      )}
      {loading ? (
        <div className="py-12 text-center text-sm text-(--c-text-2)">Cargando…</div>
      ) : students.length ? (
        <SchoolStudentsTable
          key={activeSchool.school.id}
          students={students}
          schoolId={activeSchool.school.id}
          timezone={activeSchool.school.timezone || 'America/Mexico_City'}
          canReadPayments={isDirector || isStudentAccount}
          labelFilter={labelFilter}
          query={studentQuery}
          onOpen={setHistoryStudent}
          labels={(student) =>
            canAssignClasses && labelData.assignments[student.id]?.length ? (
              <StudentLabels
                studentId={student.id}
                schoolId={activeSchool.school.id}
                readOnly
                compact
                tiny
                horizontal
                data={{
                  labels: labelData.labels,
                  selected: labelData.assignments[student.id] || [],
                }}
              />
            ) : null
          }
        />
      ) : (
        <div className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-[var(--r-md)] border border-dashed border-(--c-ocean-mid) bg-white p-8 text-center">
          <FiUsers className="text-3xl text-(--c-ocean-mid)" aria-hidden="true" />
          <h2 className="font-bold text-(--c-ocean)">
            {isDirector
              ? `Aún no tienes ${participantPlural}`
              : `Tus ${participantPlural} adicionales`}
          </h2>
          <p className="max-w-md text-sm text-(--c-text-2)">
            {isDirector
              ? activeSchool.school.isPublic
                ? `Comparte el enlace para que soliciten unirse a ${activeSchool.school.name}, o invítalos por correo.`
                : `Invítalos por correo para que se unan a ${activeSchool.school.name}.`
              : 'Gestiona personas adultas o menores mediante perfiles Adicionales.'}
          </p>
          {isDirector && (
            <div className="flex flex-wrap justify-center gap-2">
              {activeSchool.school.isPublic && (
                <button
                  type="button"
                  onClick={() => void copyInvitationLink()}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-(--c-ocean) px-4 text-sm font-bold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--c-aqua-strong)"
                >
                  <FiShare2 aria-hidden="true" /> Compartir enlace de invitación
                </button>
              )}
              <button
                type="button"
                onClick={() => openStudentForm(true)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-(--c-border) bg-white px-4 text-sm font-bold text-(--c-ocean) hover:bg-(--c-surface) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--c-aqua-strong)"
              >
                <FiMail aria-hidden="true" /> Invitar por correo
                {accessBadge}
              </button>
            </div>
          )}
          {isDirector && inviteLinkStatus !== 'idle' && (
            <p
              role={inviteLinkStatus === 'error' ? 'alert' : 'status'}
              className="text-sm font-semibold text-(--c-ocean)"
            >
              {inviteLinkStatus === 'copied'
                ? 'Enlace copiado. Al abrirlo, podrán solicitar acceso a tu escuela.'
                : 'No pudimos copiar el enlace. Inténtalo de nuevo.'}
            </p>
          )}
        </div>
      )}
      {historyStudent && isDirector && (
        <StudentProfileModal
          key={`${selected.school.id}-${historyStudent.id}`}
          studentId={historyStudent.id}
          schoolId={selected.school.id}
          name={historyStudent.name}
          initialProfile={historyStudent}
          onUpdated={() => {
            void getAuthed(
              `/api/schools/${activeSchool.school.id}/students?includeAgendaStudents=true`
            )
              .then((response) => response.json())
              .then((payload) => setStudents(payload.students || []))
              .catch(() => setMessage('No se pudo actualizar la lista de alumnos.'))
          }}
          onClose={() => {
            setHistoryStudent(null)
            setLabelRevision((current) => current + 1)
          }}
        />
      )}
      {historyStudent && !isDirector && (
        <SchoolStudentHistory
          key={`${selected.school.id}-${historyStudent.id}`}
          schoolId={selected.school.id}
          timezone={selected.school.timezone || 'America/Mexico_City'}
          student={historyStudent}
          canAssign={canAssignClasses}
          isDirector={isDirector}
          viewerId={selected.membership.userId}
          onClose={() => {
            setHistoryStudent(null)
            setLabelRevision((current) => current + 1)
          }}
        />
      )}
      {showStudent && (
        <StudentForm
          schoolId={selected.school.id}
          initialInvite={studentInviteMode}
          canInvite={canAssignClasses}
          header={
            isDirector &&
            pendingAccessCount > 0 && (
              <SchoolAccessRequests
                key={`access-requests:${selected.school.id}`}
                schoolId={selected.school.id}
                onApproved={async () => {
                  const response = await getAuthed(
                    `/api/schools/${activeSchool.school.id}/students?includeAgendaStudents=true`
                  )
                  const payload = await response.json()
                  setStudents(payload.students || [])
                }}
              />
            )
          }
          onClose={() => {
            setShowStudent(false)
            setStudentInviteMode(false)
          }}
          onCreated={(student) => {
            if (student) {
              setStudents((current) =>
                [...current.filter((item) => item.id !== student.id), student].sort((a, b) =>
                  a.name.localeCompare(b.name)
                )
              )
            }
            setShowStudent(false)
            setStudentInviteMode(false)
          }}
        />
      )}
    </section>
  )
}

export function StudentForm({
  schoolId,
  initialName = '',
  initialInvite = false,
  onPersonalCreated,
  canInvite,
  header,
  onClose,
  onCreated,
}: {
  schoolId?: string
  initialName?: string
  initialInvite?: boolean
  onPersonalCreated?: (student: {
    athleteId: string
    name: string
    email: string | null
    phone?: string
  }) => void
  canInvite: boolean
  /** Shown above the form, e.g. pending access requests to review. */
  header?: ReactNode
  onClose: () => void
  onCreated: (student: SchoolStudent | null, invitation?: SchoolInvitation | null) => void
}) {
  const terminology = useSchoolTerminology()
  const participantSingular = terminology.schoolId ? terminology.participantSingular : 'alumno'
  const [form, setForm] = useState({
    name: initialName,
    birthDate: '',
    gender: 'varonil' as SchoolGender,
    guardianName: '',
    guardianRelationship: '',
    guardianPhone: '',
    studentEmail: '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [limitMessage, setLimitMessage] = useState<string | null>(null)
  // School students only: send the email invitation when saving.
  const [invite, setInvite] = useState(initialInvite)
  const [profiles, setProfiles] = useState<AdditionalProfile[]>([])
  const [additionalProfileId, setAdditionalProfileId] = useState('')
  useEffect(() => {
    if (canInvite) return
    getAuthed('/api/additional-profiles')
      .then((r) => r.json())
      .then((p) => setProfiles(p.profiles || []))
      .catch(() => setError('No se pudieron cargar tus Adicionales.'))
  }, [canInvite])

  const [existingStudents, setExistingStudents] = useState<
    Array<{
      id?: string
      athleteId?: string
      name: string
      email?: string | null
      phone?: string
      studentEmail?: string
      guardianPhone?: string
    }>
  >([])
  const [matchesLoading, setMatchesLoading] = useState(canInvite)
  const [matchesFailed, setMatchesFailed] = useState(false)
  useEffect(() => {
    if (!canInvite) return
    let active = true
    setMatchesLoading(true)
    setMatchesFailed(false)
    getAuthed(schoolId ? `/api/schools/${schoolId}/students` : '/api/coach/students')
      .then((response) => response.json())
      .then((payload) => {
        if (active) setExistingStudents(payload.students || [])
      })
      .catch(() => {
        if (active) setMatchesFailed(true)
      })
      .finally(() => {
        if (active) setMatchesLoading(false)
      })
    return () => {
      active = false
    }
  }, [schoolId, canInvite])
  const matchingStudents = existingStudents.filter((student) =>
    entityNameMatches(student.name, form.name)
  )
  const exactMatch = matchingStudents.some(
    (student) => normalizeEntitySearch(student.name) === normalizeEntitySearch(form.name)
  )
  const cannotCreate = canInvite && (matchesLoading || matchesFailed || exactMatch)

  const validEmail = /^\S+@\S+\.\S+$/.test(form.studentEmail.trim())
  const canSendInvite = canInvite && Boolean(schoolId)
  const sendingInvite = canSendInvite && invite && validEmail
  // Only an email: invite the person to fill in their own data.
  const inviteOnly = sendingInvite && !form.name.trim()

  async function save(sendInvitation: boolean) {
    if (sendInvitation && !/^\S+@\S+\.\S+$/.test(form.studentEmail.trim())) {
      setError('Escribe un correo válido para enviar la invitación.')
      return
    }
    if (cannotCreate) return
    setSaving(true)
    setError(null)
    setLimitMessage(null)
    try {
      if (!schoolId) {
        const response = await postAuthed('/api/coach/students', {
          name: form.name,
          email: form.studentEmail,
          phone: form.guardianPhone,
          birthDate: form.birthDate,
          gender: form.gender,
        })
        const payload = await response.json()
        onPersonalCreated?.(payload.student)
        return
      }
      const response = await postAuthed(`/api/schools/${schoolId}/students`, {
        ...form,
        additionalProfileId,
        sendInvitation,
      })
      const payload = (await response.json()) as {
        student: SchoolStudent
        invitation?: SchoolInvitation | null
      }
      onCreated(payload.student, payload.invitation)
    } catch (cause) {
      const limit = planLimitMessageOf(cause)
      if (limit) setLimitMessage(limit)
      else setError('No se pudo guardar el registro.')
    } finally {
      setSaving(false)
    }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (sendingInvite) await sendInvitationOnly()
    else await save(false)
  }

  async function sendInvitationOnly() {
    if (!validEmail) {
      setError('Escribe un correo válido para enviar la invitación.')
      return
    }
    if (!schoolId) {
      if (form.name.trim().length < 2) {
        setError('Escribe el nombre del atleta para enviar la invitación.')
        return
      }
      await save(true)
      return
    }
    const hasStudentData = form.name.trim().length >= 2 && form.birthDate && form.gender
    if (hasStudentData) {
      await save(true)
      return
    }
    setSaving(true)
    setError(null)
    setLimitMessage(null)
    try {
      const response = await postAuthed(`/api/schools/${schoolId}/invitations`, {
        email: form.studentEmail,
        role: 'student',
      })
      const payload = (await response.json()) as { invitation: SchoolInvitation }
      onCreated(null, payload.invitation)
    } catch (cause) {
      const limit = planLimitMessageOf(cause)
      if (limit) setLimitMessage(limit)
      else setError('No se pudo enviar la invitación.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      label={canInvite ? `Agregar ${participantSingular}` : 'Agregar Adicional'}
      keyboardAware
      fullBleedMobile
    >
      {header && <div className="mb-4 px-4 sm:px-0">{header}</div>}
      <form onSubmit={submit} className="grid gap-4 px-4 pb-3 sm:px-0 sm:pb-0">
        <h2 className="text-xl font-bold text-(--c-ocean)">
          {canInvite ? `Agregar ${participantSingular}` : 'Agregar Adicional'}
        </h2>
        {!canInvite && (
          <>
            <label className="grid gap-1 text-sm font-semibold">
              Adicional
              <select
                required
                className="min-h-11 w-full rounded-[var(--r-sm)] border border-(--c-border) bg-white px-3 font-normal focus:outline-2 focus:outline-(--c-aqua-strong)"
                value={additionalProfileId}
                onChange={(event) => {
                  const profile = profiles.find((p) => p.id === event.target.value)
                  setAdditionalProfileId(event.target.value)
                  if (profile)
                    setForm((current) => ({
                      ...current,
                      name: profile.name,
                      birthDate: profile.birthDate,
                      gender: profile.gender,
                    }))
                }}
              >
                <option value="">Selecciona un Adicional</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <Link href="/profile" className="font-semibold underline">
              Crear Adicional en Mi perfil
            </Link>
          </>
        )}
        {canInvite && (
          <>
            <PersonFields
              value={{
                name: form.name,
                phone: form.guardianPhone,
                birthDate: form.birthDate,
                gender: form.gender,
              }}
              onChange={(next) =>
                setForm((current) => ({
                  ...current,
                  name: next.name,
                  guardianPhone: next.phone,
                  birthDate: next.birthDate,
                  gender: next.gender,
                }))
              }
              required={inviteOnly ? [] : ['name', 'birthDate']}
              disabled={saving}
            />
            <Text
              label="Correo (opcional)"
              value={form.studentEmail}
              onChange={(value) => setForm({ ...form, studentEmail: value })}
              type="email"
            />
            {canSendInvite && (
              <label
                className={`flex min-h-11 items-start gap-3 text-sm ${validEmail ? 'cursor-pointer' : 'opacity-60'}`}
              >
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm mt-0.5"
                  checked={invite && validEmail}
                  disabled={!validEmail || saving}
                  onChange={(event) => setInvite(event.target.checked)}
                />
                <span className="grid gap-0.5">
                  <span className="font-semibold">Enviar invitación al guardar</span>
                  <span className="text-xs text-(--c-text-2)">
                    {validEmail
                      ? 'Le llegará un correo para unirse a la escuela. Si solo escribes el correo, la persona completa sus datos.'
                      : 'Escribe un correo válido para poder invitar.'}
                  </span>
                </span>
              </label>
            )}
          </>
        )}
        {canInvite && (
          <ExistingEntityMatches
            items={matchingStudents}
            getKey={(student) => student.id || student.athleteId || ''}
            title="Atletas que ya existen"
            loading={matchesLoading}
            loadingMessage="Buscando atletas existentes…"
            error={
              matchesFailed
                ? 'No pudimos comprobar los atletas existentes. Cierra el formulario e inténtalo de nuevo.'
                : undefined
            }
            exactMatchMessage={
              exactMatch ? 'Ya existe un atleta con este nombre. Usa su registro.' : undefined
            }
            disabled={saving}
            renderItem={(student, action) => (
              <StudentListRow
                student={{ ...student, email: student.studentEmail || student.email }}
                action={action}
              />
            )}
            onSelect={(student) => {
              if (schoolId) onCreated(student as SchoolStudent)
              else if (student.athleteId)
                onPersonalCreated?.({
                  athleteId: student.athleteId,
                  name: student.name,
                  email: student.email || null,
                  phone: student.phone,
                })
            }}
          />
        )}
        {limitMessage && <PlanLimitNotice message={limitMessage} />}
        {error && <p className="text-sm text-(--c-error,#b91c1c)">{error}</p>}
        <button
          type="submit"
          disabled={saving || cannotCreate || (!canInvite && !additionalProfileId)}
          className="btn btn-primary min-h-11"
        >
          {saving
            ? 'Guardando…'
            : inviteOnly
              ? 'Enviar invitación'
              : sendingInvite
                ? 'Guardar y enviar invitación'
                : `Guardar ${participantSingular}`}
        </button>
      </form>
    </Sheet>
  )
}

function Text({
  label,
  value,
  onChange,
  required = false,
  type = 'text',
}: {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  type?: string
}) {
  return (
    <label className="grid gap-1 text-sm font-semibold text-(--c-ocean)">
      {label}
      <input
        required={required}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 rounded-[var(--r-sm)] border border-(--c-border) px-3 font-normal"
      />
    </label>
  )
}
