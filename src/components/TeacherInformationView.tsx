import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Edit3,
  Phone,
  Plus,
  Save,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  APPOINTMENT_OPTIONS,
  CLASS_GROUP_OPTIONS,
  DAYS_OF_WEEK,
  PRIMARY_SUBJECTS,
  SHORT_DAY_LABELS,
  TEACHER_COLOR_PALETTE,
  TEACHER_ROLES,
  TEACHER_STREAMS,
  WB_INDIAN_SUBJECTS,
  formatTime12Hour,
  generateClassLabels,
  generateSectionLabels,
  getDefaultClassGroupForAppointment,
} from '../constants/schoolConstants';
import type {
  AppointmentType,
  ClassGroup,
  DayOfWeek,
  PartTimerMode,
  RoutineSlot,
  SchoolProfile,
  Teacher,
  TeacherRole,
  TeacherStream,
} from '../types/school';

interface TeacherInformationViewProps {
  profile: SchoolProfile;
  teachers: Teacher[];
  routineSlots: RoutineSlot[];
  customSubjects: string[];
  onSaveTeacher: (teacher: Teacher) => Promise<void>;
  onDeleteTeacher: (teacherId: string) => Promise<void>;
  onRegisterCustomSubject: (subjectName: string) => Promise<void>;
}

function getTodayDayName(): DayOfWeek {
  const jsDay = new Date().getDay();
  if (jsDay === 0) return 'Monday';
  return DAYS_OF_WEEK[jsDay - 1] ?? 'Monday';
}

export const TeacherInformationView: React.FC<TeacherInformationViewProps> = ({
  profile,
  teachers,
  routineSlots,
  customSubjects,
  onSaveTeacher,
  onDeleteTeacher,
  onRegisterCustomSubject,
}) => {
  const isPrimarySchool = profile.schoolType === 'Primary';

  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);
  const [dayCardDay, setDayCardDay] = useState<DayOfWeek>(() => getTodayDayName());
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [stream, setStream] = useState<TeacherStream>('Arts');
  const [role, setRole] = useState<TeacherRole>('AT');
  const [appointment, setAppointment] = useState<AppointmentType>(
    isPrimarySchool ? 'Primary (Classes PP–IV/V)' : 'AT - Normal Section (V–VIII)'
  );
  const [classGroup, setClassGroup] = useState<ClassGroup>(
    isPrimarySchool ? 'Primary (Classes PP–V)' : 'Classes V–VIII'
  );
  const [subjectChoice, setSubjectChoice] = useState<string>('Bengali');
  const [customSubject, setCustomSubject] = useState('');
  const [preferredSubjects, setPreferredSubjects] = useState<string[]>(['Bengali']);
  const [primaryCustomInput, setPrimaryCustomInput] = useState('');
  const [takesRegularClasses, setTakesRegularClasses] = useState(true);
  const [regularDays, setRegularDays] = useState<DayOfWeek[]>([...DAYS_OF_WEEK]);
  const [partTimerAttendance, setPartTimerAttendance] = useState<'all_days' | 'specific_days'>(
    'all_days'
  );
  const [partTimerAllDayStyle, setPartTimerAllDayStyle] = useState<'fixed' | 'flexible'>(
    'flexible'
  );
  const [partTimerDays, setPartTimerDays] = useState<DayOfWeek[]>([
    'Monday',
    'Wednesday',
    'Friday',
  ]);
  const [partTimerFixedClasses, setPartTimerFixedClasses] = useState<string[]>([]);
  const [assignedClass, setAssignedClass] = useState('');
  const [assignedSection, setAssignedSection] = useState('');
  const [whatsappMobile, setWhatsappMobile] = useState('');
  const [formError, setFormError] = useState('');

  const customSubjectInputRef = useRef<HTMLInputElement>(null);

  // Auto-focus custom subject input reliably on Android when "Custom..." is picked
  useEffect(() => {
    if (subjectChoice === 'Custom...') {
      const timer = setTimeout(() => {
        customSubjectInputRef.current?.focus();
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [subjectChoice]);

  const allStandardAndCustomSubjects = useMemo(
    () => Array.from(new Set([...WB_INDIAN_SUBJECTS, ...customSubjects])),
    [customSubjects]
  );

  const primarySubjectChoices = useMemo(
    () => Array.from(new Set([...PRIMARY_SUBJECTS, ...customSubjects])),
    [customSubjects]
  );

  const classLabels = useMemo(
    () => generateClassLabels(profile.totalClasses, profile.startClassNumber),
    [profile.totalClasses, profile.startClassNumber]
  );
  const sectionLabels = useMemo(
    () => generateSectionLabels(profile.sectionsPerClass),
    [profile.sectionsPerClass]
  );
  const allClassSections = useMemo(() => {
    const out: string[] = [];
    for (const c of classLabels) {
      for (const s of sectionLabels) {
        out.push(`${c}-${s}`);
      }
    }
    return out;
  }, [classLabels, sectionLabels]);

  const selectedTeacher = useMemo(
    () => teachers.find((t) => t.id === selectedTeacherId) ?? null,
    [teachers, selectedTeacherId]
  );

  const timingMap = useMemo(
    () => new Map(profile.periodTimings.map((pt) => [pt.periodNumber, pt])),
    [profile.periodTimings]
  );

  const openAddForm = () => {
    setEditingId(null);
    setName('');
    setStream('Arts');
    setRole('AT');
    setAppointment(
      isPrimarySchool ? 'Primary (Classes PP–IV/V)' : 'AT - Normal Section (V–VIII)'
    );
    setClassGroup(isPrimarySchool ? 'Primary (Classes PP–V)' : 'Classes V–VIII');
    setSubjectChoice('Bengali');
    setCustomSubject('');
    setPreferredSubjects(['Bengali']);
    setPrimaryCustomInput('');
    setTakesRegularClasses(true);
    setRegularDays([...DAYS_OF_WEEK]);
    setPartTimerAttendance('all_days');
    setPartTimerAllDayStyle('flexible');
    setPartTimerDays(['Monday', 'Wednesday', 'Friday']);
    setPartTimerFixedClasses([]);
    setAssignedClass('');
    setAssignedSection('');
    setWhatsappMobile('');
    setFormError('');
    setShowForm(true);
  };

  const openEditForm = (t: Teacher) => {
    setEditingId(t.id);
    setName(t.name);
    setStream(t.stream);
    setRole(t.role);
    setAppointment(t.appointment);
    setClassGroup(t.classGroup);
    if (allStandardAndCustomSubjects.includes(t.appointmentSubject)) {
      setSubjectChoice(t.appointmentSubject);
      setCustomSubject('');
    } else {
      setSubjectChoice('Custom...');
      setCustomSubject(t.appointmentSubject);
    }
    setPreferredSubjects(
      t.preferredSubjects.length
        ? t.preferredSubjects.slice(0, 3)
        : [t.appointmentSubject || 'Bengali']
    );
    setPrimaryCustomInput('');
    setTakesRegularClasses(t.takesRegularClasses);
    setRegularDays(t.regularDays.length ? t.regularDays : [...DAYS_OF_WEEK]);
    if (t.partTimerMode === 'specific_days') {
      setPartTimerAttendance('specific_days');
      setPartTimerAllDayStyle('flexible');
    } else if (t.partTimerMode === 'all_days_fixed') {
      setPartTimerAttendance('all_days');
      setPartTimerAllDayStyle('fixed');
    } else {
      setPartTimerAttendance('all_days');
      setPartTimerAllDayStyle('flexible');
    }
    setPartTimerDays(
      t.partTimerDays.length ? t.partTimerDays : ['Monday', 'Wednesday', 'Friday']
    );
    setPartTimerFixedClasses(t.partTimerFixedClasses);
    setAssignedClass(t.assignedClass);
    setAssignedSection(t.assignedSection);
    setWhatsappMobile(t.whatsappMobile);
    setFormError('');
    setShowForm(true);
  };

  const handleRoleChange = (nextRole: TeacherRole) => {
    setRole(nextRole);
    if (nextRole === 'HT' || nextRole === 'TIC') {
      setTakesRegularClasses(false);
      setAppointment('HT / TIC (Head / In-Charge)');
      setClassGroup('All Classes');
    } else if (nextRole === 'PARA TEACHER') {
      setTakesRegularClasses(true);
      setAppointment('Para Teacher');
      setClassGroup(isPrimarySchool ? 'Primary (Classes PP–V)' : 'Classes V–VIII');
    } else if (nextRole === 'PART TIMER') {
      setTakesRegularClasses(true);
      setAppointment('Part-Timer');
      setClassGroup(isPrimarySchool ? 'Primary (Classes PP–V)' : 'Classes V–XII');
    } else {
      setTakesRegularClasses(true);
      setAppointment(
        isPrimarySchool ? 'Primary (Classes PP–IV/V)' : 'AT - Normal Section (V–VIII)'
      );
      setClassGroup(isPrimarySchool ? 'Primary (Classes PP–V)' : 'Classes V–VIII');
    }
  };

  const toggleDayInList = (
    day: DayOfWeek,
    list: DayOfWeek[],
    setter: React.Dispatch<React.SetStateAction<DayOfWeek[]>>
  ) => {
    setter(list.includes(day) ? list.filter((d) => d !== day) : [...list, day]);
  };

  const toggleFixedClass = (clsSec: string) => {
    setPartTimerFixedClasses((prev) =>
      prev.includes(clsSec) ? prev.filter((x) => x !== clsSec) : [...prev, clsSec]
    );
  };

  const togglePreferredSubject = (subj: string) => {
    setPreferredSubjects((prev) => {
      if (prev.includes(subj)) {
        return prev.filter((s) => s !== subj);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), subj];
      }
      return [...prev, subj];
    });
  };

  const handleAddPrimaryCustomSubject = async () => {
    const trimmed = primaryCustomInput.trim();
    if (!trimmed) return;
    await onRegisterCustomSubject(trimmed);
    setPreferredSubjects((prev) => {
      if (prev.includes(trimmed)) return prev;
      if (prev.length >= 3) return [...prev.slice(1), trimmed];
      return [...prev, trimmed];
    });
    setPrimaryCustomInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedSubject = isPrimarySchool
      ? preferredSubjects[0] ?? 'Bengali'
      : subjectChoice === 'Custom...'
        ? customSubject.trim()
        : subjectChoice;

    if (!name.trim()) {
      setFormError('Teacher Name is required.');
      return;
    }
    if (isPrimarySchool && preferredSubjects.length === 0) {
      setFormError('Please pick at least 1 preferred subject (up to 3) for Primary teachers.');
      return;
    }
    if (!isPrimarySchool && !resolvedSubject) {
      setFormError('Please specify an Appointment Subject.');
      return;
    }
    if ((role === 'HT' || role === 'TIC') && takesRegularClasses && regularDays.length === 0) {
      setFormError('Select at least one day if HT/TIC takes regular classes.');
      return;
    }
    if (
      role === 'PART TIMER' &&
      partTimerAttendance === 'specific_days' &&
      partTimerDays.length === 0
    ) {
      setFormError('Select which days the Part-Timer attends.');
      return;
    }

    if (!isPrimarySchool && subjectChoice === 'Custom...' && resolvedSubject) {
      await onRegisterCustomSubject(resolvedSubject);
    }

    const existing = editingId ? teachers.find((t) => t.id === editingId) : undefined;
    const colorHex =
      existing?.colorHex ??
      TEACHER_COLOR_PALETTE[teachers.length % TEACHER_COLOR_PALETTE.length];

    let ptMode: PartTimerMode = 'all_days_flexible';
    if (role === 'PART TIMER') {
      ptMode =
        partTimerAttendance === 'specific_days'
          ? 'specific_days'
          : partTimerAllDayStyle === 'fixed'
            ? 'all_days_fixed'
            : 'all_days_flexible';
    }

    const teacherObj: Teacher = {
      id: existing?.id ?? `tch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      colorHex,
      stream: isPrimarySchool ? 'Arts' : stream,
      role,
      appointment,
      classGroup: isPrimarySchool ? 'Primary (Classes PP–V)' : classGroup,
      appointmentSubject: resolvedSubject,
      preferredSubjects: isPrimarySchool
        ? preferredSubjects.slice(0, 3)
        : [resolvedSubject],
      takesRegularClasses:
        role === 'HT' || role === 'TIC' ? takesRegularClasses : true,
      regularDays:
        role === 'HT' || role === 'TIC' ? regularDays : [...DAYS_OF_WEEK],
      partTimerMode: ptMode,
      partTimerDays:
        role === 'PART TIMER' && partTimerAttendance === 'specific_days'
          ? partTimerDays
          : [...DAYS_OF_WEEK],
      partTimerFixedClasses:
        role === 'PART TIMER' &&
        partTimerAttendance === 'all_days' &&
        partTimerAllDayStyle === 'fixed'
          ? partTimerFixedClasses
          : [],
      assignedClass,
      assignedSection: assignedClass ? assignedSection || 'A' : '',
      whatsappMobile: whatsappMobile.trim(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };

    await onSaveTeacher(teacherObj);
    setShowForm(false);
    setSelectedTeacherId(teacherObj.id);
  };

  // Day-Card data for selectedTeacher
  const selectedTeacherWeeklyCount = useMemo(() => {
    if (!selectedTeacher) return 0;
    return routineSlots.filter((s) => s.teacherId === selectedTeacher.id).length;
  }, [routineSlots, selectedTeacher]);

  const selectedTeacherDaySchedule = useMemo(() => {
    if (!selectedTeacher) return [];
    const maxP = profile.dayPeriods[dayCardDay] ?? 7;
    const rows: Array<{
      periodNumber: number;
      slot: RoutineSlot | null;
      timeStr: string;
    }> = [];
    for (let p = 1; p <= maxP; p++) {
      const slot =
        routineSlots.find(
          (s) =>
            s.day === dayCardDay &&
            s.periodNumber === p &&
            s.teacherId === selectedTeacher.id
        ) ?? null;
      const t = timingMap.get(p);
      rows.push({
        periodNumber: p,
        slot,
        timeStr: t ? `${formatTime12Hour(t.startTime)}–${formatTime12Hour(t.endTime)}` : '',
      });
    }
    return rows;
  }, [selectedTeacher, dayCardDay, profile.dayPeriods, routineSlots, timingMap]);

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4">
        <div>
          <h2 className="text-lg font-display font-bold text-slate-900">
            Teacher Directory ({teachers.length})
          </h2>
          <p className="text-xs text-slate-500">
            Every teacher has a distinct colour · Tap any teacher to inspect details & Day-Card
          </p>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-semibold flex items-center gap-2 shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Add Teacher</span>
        </button>
      </div>

      {/* Directory + Details & Day-Card Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {teachers.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center mx-auto">
                <UserPlus className="w-6 h-6" />
              </div>
              <div className="text-base font-display font-bold text-slate-900">
                No teachers saved yet
              </div>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Tap &ldquo;Add Teacher&rdquo; to register your HT/TIC, Assistant Teachers, Para Teachers, and Part-Timers in local SQLite.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {teachers.map((t) => {
                const isSelected = selectedTeacherId === t.id;
                const weeklyCnt = routineSlots.filter((s) => s.teacherId === t.id).length;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTeacherId(t.id)}
                    className={`w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 transition-colors ${
                      isSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-display font-bold text-sm shrink-0"
                        style={{ backgroundColor: t.colorHex }}
                      >
                        {t.name
                          .split(' ')
                          .map((p) => p[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div
                          className="text-base font-display font-bold truncate"
                          style={{ color: t.colorHex }}
                        >
                          {t.name}
                        </div>
                        <div className="text-xs text-slate-600 truncate">
                          {t.role} ·{' '}
                          {isPrimarySchool
                            ? t.preferredSubjects.join(', ') || t.appointmentSubject
                            : `${t.appointmentSubject} · ${t.stream}`}
                          {t.assignedClass
                            ? ` · CT: ${t.assignedClass}-${t.assignedSection}`
                            : ''}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-bold text-indigo-700">Day-Card →</div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {weeklyCnt} cls/wk
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Full Profile Detail + Teacher Day-Card Panel */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
          {selectedTeacher ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-display font-bold text-base shrink-0"
                    style={{ backgroundColor: selectedTeacher.colorHex }}
                  >
                    {selectedTeacher.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h3
                      className="text-lg font-display font-extrabold"
                      style={{ color: selectedTeacher.colorHex }}
                    >
                      {selectedTeacher.name}
                    </h3>
                    <div className="text-xs text-slate-500">
                      {selectedTeacher.role}
                      {!isPrimarySchool ? ` · ${selectedTeacher.stream} Stream` : ''} ·{' '}
                      <span className="tabular-nums font-semibold">
                        {selectedTeacherWeeklyCount} classes/week
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditForm(selectedTeacher)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
                    aria-label="Edit teacher"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteTeacher(selectedTeacher.id);
                      setSelectedTeacherId(null);
                    }}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-red-600 hover:bg-red-50"
                    aria-label="Delete teacher"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <dl className="divide-y divide-slate-100 text-sm">
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-slate-500">Appointment</dt>
                  <dd className="font-semibold text-slate-900 text-right">
                    {selectedTeacher.appointment}
                  </dd>
                </div>
                {!isPrimarySchool && (
                  <div className="py-2 flex justify-between gap-2">
                    <dt className="text-slate-500">Class Group</dt>
                    <dd className="font-semibold text-slate-900">
                      {selectedTeacher.classGroup}
                    </dd>
                  </div>
                )}
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-slate-500">
                    {isPrimarySchool ? 'Preferred Subjects' : 'Appointment Subject'}
                  </dt>
                  <dd className="font-semibold text-slate-900 text-right">
                    {isPrimarySchool
                      ? selectedTeacher.preferredSubjects.join(', ') ||
                        selectedTeacher.appointmentSubject
                      : selectedTeacher.appointmentSubject}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-slate-500">Class Teacher</dt>
                  <dd className="font-semibold text-slate-900">
                    {selectedTeacher.assignedClass
                      ? `${selectedTeacher.assignedClass} - Sec ${selectedTeacher.assignedSection}`
                      : 'Unassigned'}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-slate-500">WhatsApp Mobile</dt>
                  <dd className="font-semibold text-slate-900 flex items-center gap-1 tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{selectedTeacher.whatsappMobile || 'Not provided'}</span>
                  </dd>
                </div>
              </dl>

              {/* Teacher Day-Card View */}
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-display font-bold text-slate-900">
                    <Calendar className="w-4 h-4 text-indigo-700" />
                    <span>Teacher Day-Card ({SHORT_DAY_LABELS[dayCardDay]})</span>
                  </div>
                  <div className="text-xs font-bold text-indigo-700 tabular-nums">
                    {selectedTeacherDaySchedule.filter((r) => r.slot !== null).length} assigned ·{' '}
                    {selectedTeacherDaySchedule.filter((r) => r.slot === null).length} free
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {DAYS_OF_WEEK.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDayCardDay(d)}
                      className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                        dayCardDay === d
                          ? 'bg-indigo-700 text-white border-indigo-700'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {SHORT_DAY_LABELS[d]}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedTeacherDaySchedule.map(({ periodNumber, slot, timeStr }) => (
                    <div
                      key={periodNumber}
                      className={`rounded-xl border p-2.5 text-xs ${
                        slot
                          ? 'bg-indigo-50/70 border-indigo-200 text-slate-900'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-bold">
                        <span>Period {periodNumber}</span>
                        {timeStr && (
                          <span className="text-[10px] font-normal tabular-nums opacity-75">
                            {timeStr}
                          </span>
                        )}
                      </div>
                      {slot ? (
                        <div className="mt-1 font-semibold text-indigo-950">
                          {slot.classLabel}-{slot.section} · {slot.subject}
                        </div>
                      ) : (
                        <div className="mt-1 italic">Free / Off Period</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-sm text-slate-500">
              Tap any teacher from the colourful list to view their profile details and daily/weekly Day-Card.
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Teacher Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Teacher Form"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setShowForm(false)}
          />
          <form
            onSubmit={handleSubmit}
            className="relative z-10 w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-display font-bold text-slate-900">
                {editingId ? 'Edit Teacher Profile' : 'Add New Teacher'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              {formError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Teacher Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name of teacher"
                  className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  required
                />
              </div>

              <div className={`grid grid-cols-1 ${isPrimarySchool ? '' : 'sm:grid-cols-2'} gap-3.5`}>
                {!isPrimarySchool && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Teacher Stream *
                    </label>
                    <select
                      value={stream}
                      onChange={(e) => setStream(e.target.value as TeacherStream)}
                      className="w-full min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                    >
                      {TEACHER_STREAMS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Teacher Role (5 Options) *
                  </label>
                  <select
                    value={role}
                    onChange={(e) => handleRoleChange(e.target.value as TeacherRole)}
                    className="w-full min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    {TEACHER_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Conditional HT / TIC Regular Class Opt-In */}
              {(role === 'HT' || role === 'TIC') && (
                <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200 p-4 space-y-3">
                  <div className="text-xs font-bold text-indigo-950">
                    {role} Regular Class Preference (Optional)
                  </div>
                  <p className="text-xs text-indigo-900/80">
                    By default, {role} does not receive regular periods in Auto Routine (while staying eligible as a substitute teacher). Do they want to take regular classes?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setTakesRegularClasses(false)}
                      className={`min-h-[40px] px-4 rounded-xl text-xs font-bold border ${
                        !takesRegularClasses
                          ? 'bg-indigo-700 text-white border-indigo-700'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      No (Substitute Only)
                    </button>
                    <button
                      type="button"
                      onClick={() => setTakesRegularClasses(true)}
                      className={`min-h-[40px] px-4 rounded-xl text-xs font-bold border ${
                        takesRegularClasses
                          ? 'bg-indigo-700 text-white border-indigo-700'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      Yes, Include in Routine
                    </button>
                  </div>

                  {takesRegularClasses && (
                    <div>
                      <div className="text-xs font-semibold text-indigo-900 mb-1.5">
                        Select Days for Regular Classes:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {DAYS_OF_WEEK.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => toggleDayInList(d, regularDays, setRegularDays)}
                            className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold border ${
                              regularDays.includes(d)
                                ? 'bg-indigo-700 text-white border-indigo-700'
                                : 'bg-white text-slate-600 border-slate-300'
                            }`}
                          >
                            {SHORT_DAY_LABELS[d]}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Conditional PART TIMER Schedule Options */}
              {role === 'PART TIMER' && (
                <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-4 space-y-3">
                  <div className="text-xs font-bold text-amber-950">
                    Part-Timer Attendance & Class Mode
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPartTimerAttendance('all_days')}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold border ${
                        partTimerAttendance === 'all_days'
                          ? 'bg-amber-700 text-white border-amber-700'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      Comes All Days
                    </button>
                    <button
                      type="button"
                      onClick={() => setPartTimerAttendance('specific_days')}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold border ${
                        partTimerAttendance === 'specific_days'
                          ? 'bg-amber-700 text-white border-amber-700'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      Specific Days Only
                    </button>
                  </div>

                  {partTimerAttendance === 'specific_days' ? (
                    <div>
                      <div className="text-xs font-semibold text-amber-900 mb-1.5">
                        Select Attending Days:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {DAYS_OF_WEEK.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => toggleDayInList(d, partTimerDays, setPartTimerDays)}
                            className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold border ${
                              partTimerDays.includes(d)
                                ? 'bg-amber-700 text-white border-amber-700'
                                : 'bg-white text-slate-600 border-slate-300'
                            }`}
                          >
                            {SHORT_DAY_LABELS[d]}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="text-xs font-semibold text-amber-900">
                        Class Assignment Style:
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setPartTimerAllDayStyle('flexible')}
                          className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold border ${
                            partTimerAllDayStyle === 'flexible'
                              ? 'bg-amber-700 text-white border-amber-700'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          Flexible / As-Needed
                        </button>
                        <button
                          type="button"
                          onClick={() => setPartTimerAllDayStyle('fixed')}
                          className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold border ${
                            partTimerAllDayStyle === 'fixed'
                              ? 'bg-amber-700 text-white border-amber-700'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          Fixed / Specific Classes
                        </button>
                      </div>

                      {partTimerAllDayStyle === 'fixed' && (
                        <div>
                          <div className="text-xs text-amber-900 mb-1.5">
                            Pick Fixed Classes/Sections:
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {allClassSections.map((cs) => (
                              <button
                                key={cs}
                                type="button"
                                onClick={() => toggleFixedClass(cs)}
                                className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold border ${
                                  partTimerFixedClasses.includes(cs)
                                    ? 'bg-amber-700 text-white border-amber-700'
                                    : 'bg-white text-slate-700 border-slate-300'
                                }`}
                              >
                                {cs}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Appointment & Class Group (Hide single-subject/stream restrictions in Primary mode) */}
              {!isPrimarySchool && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Appointment *
                    </label>
                    <select
                      value={appointment}
                      onChange={(e) => {
                        const val = e.target.value as AppointmentType;
                        setAppointment(val);
                        setClassGroup(getDefaultClassGroupForAppointment(val));
                      }}
                      className="w-full min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                    >
                      {APPOINTMENT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Appointment Class Group
                    </label>
                    <select
                      value={classGroup}
                      onChange={(e) => setClassGroup(e.target.value as ClassGroup)}
                      className="w-full min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                    >
                      {CLASS_GROUP_OPTIONS.map((grp) => (
                        <option key={grp} value={grp}>
                          {grp}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Subject Selection: Primary (up to 3 preferred subjects) vs Standard */}
              {isPrimarySchool ? (
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-800">
                      Preferred Subjects (Choose up to 3) *
                    </label>
                    <span className="text-xs font-semibold text-indigo-700 tabular-nums">
                      {preferredSubjects.length}/3 selected
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {primarySubjectChoices.map((subj) => {
                      const active = preferredSubjects.includes(subj);
                      return (
                        <button
                          key={subj}
                          type="button"
                          onClick={() => togglePreferredSubject(subj)}
                          className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 ${
                            active
                              ? 'bg-indigo-700 text-white border-indigo-700'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5" />}
                          <span>{subj}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={primaryCustomInput}
                      onChange={(e) => setPrimaryCustomInput(e.target.value)}
                      placeholder="Add custom primary subject..."
                      className="flex-1 min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddPrimaryCustomSubject}
                      className="min-h-[42px] px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
                    >
                      Add
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Appointment Subject *
                  </label>
                  <select
                    value={subjectChoice}
                    onChange={(e) => setSubjectChoice(e.target.value)}
                    className="w-full min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    {allStandardAndCustomSubjects.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                    <option value="Custom...">Custom Subject...</option>
                  </select>
                  {subjectChoice === 'Custom...' && (
                    <input
                      ref={customSubjectInputRef}
                      type="text"
                      value={customSubject}
                      onChange={(e) => setCustomSubject(e.target.value)}
                      placeholder="Type custom subject name (syncs app-wide)"
                      className="mt-2 w-full min-h-[46px] px-3.5 py-2 rounded-xl border-2 border-indigo-400 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Class Teacher Assign (Optional)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={assignedClass}
                      onChange={(e) => {
                        setAssignedClass(e.target.value);
                        if (e.target.value && !assignedSection) {
                          setAssignedSection('A');
                        }
                      }}
                      className="min-h-[46px] px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                    >
                      <option value="">Unassigned</option>
                      {classLabels.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      value={assignedSection}
                      disabled={!assignedClass}
                      onChange={(e) => setAssignedSection(e.target.value)}
                      className="min-h-[46px] px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-sm disabled:opacity-50"
                    >
                      <option value="">Sec</option>
                      {sectionLabels.map((s) => (
                        <option key={s} value={s}>
                          Sec {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp Mobile Number
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={whatsappMobile}
                    onChange={(e) => setWhatsappMobile(e.target.value)}
                    placeholder="e.g. 9830012345"
                    className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 pb-safe flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="min-h-[46px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[46px] px-5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-bold flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>Save Teacher</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
