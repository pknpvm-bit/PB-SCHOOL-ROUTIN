import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Lock,
  Plus,
  Unlock,
} from 'lucide-react';
import {
  DAYS_OF_WEEK,
  SHORT_DAY_LABELS,
  WB_INDIAN_SUBJECTS,
  formatTime12Hour,
  generateClassLabels,
  generateSectionLabels,
  getTiffinTimeRange,
  isClassXIToXII,
} from '../constants/schoolConstants';
import type {
  ClassSubjectConfig,
  DayOfWeek,
  RoutineSlot,
  SchoolProfile,
  Teacher,
} from '../types/school';
import { validateManualSlotChange } from '../utils/routineValidator';

interface EditRoutineViewProps {
  profile: SchoolProfile;
  teachers: Teacher[];
  classSubjects: ClassSubjectConfig[];
  customSubjects: string[];
  routineSlots: RoutineSlot[];
  onToggleSlotLock: (slotId: string) => Promise<void>;
  onSaveSlot: (slot: RoutineSlot) => Promise<void>;
  onReplaceAllSlots: (slots: RoutineSlot[]) => Promise<void>;
}

export const EditRoutineView: React.FC<EditRoutineViewProps> = ({
  profile,
  teachers,
  classSubjects,
  customSubjects,
  routineSlots,
  onToggleSlotLock,
  onSaveSlot,
  onReplaceAllSlots,
}) => {
  const classLabels = useMemo(
    () => generateClassLabels(profile.totalClasses, profile.startClassNumber),
    [profile.totalClasses, profile.startClassNumber]
  );
  const sectionLabels = useMemo(
    () => generateSectionLabels(profile.sectionsPerClass),
    [profile.sectionsPerClass]
  );

  const [viewMode, setViewMode] = useState<'class' | 'all-teachers'>('class');
  const [selectedClass, setSelectedClass] = useState(classLabels[0] ?? 'Class V');
  const [selectedSection, setSelectedSection] = useState(sectionLabels[0] ?? 'A');
  const [teacherViewDay, setTeacherViewDay] = useState<DayOfWeek>('Monday');
  const [swapFirstSlot, setSwapFirstSlot] = useState<RoutineSlot | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Parallel XI-XII quick add modal state
  const [parallelTarget, setParallelTarget] = useState<{
    day: DayOfWeek;
    periodNumber: number;
  } | null>(null);
  const [parallelSubject, setParallelSubject] = useState('Computer Science/Application');
  const [parallelTeacherId, setParallelTeacherId] = useState(teachers[0]?.id ?? '');

  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const maxPeriods = Math.max(...Object.values(profile.dayPeriods), 7);
  const tiffinRange = getTiffinTimeRange(profile);
  const timingMap = new Map(profile.periodTimings.map((pt) => [pt.periodNumber, pt]));

  const notify = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3000);
  };

  const handleSwapClick = async (slot: RoutineSlot) => {
    if (!swapFirstSlot) {
      setSwapFirstSlot(slot);
      return;
    }
    if (swapFirstSlot.id === slot.id) {
      setSwapFirstSlot(null);
      return;
    }

    const others = routineSlots.filter(
      (s) => s.id !== swapFirstSlot.id && s.id !== slot.id
    );
    const nextA: RoutineSlot = {
      ...swapFirstSlot,
      day: slot.day,
      periodNumber: slot.periodNumber,
      isManual: true,
      updatedAt: new Date().toISOString(),
    };
    const nextB: RoutineSlot = {
      ...slot,
      day: swapFirstSlot.day,
      periodNumber: swapFirstSlot.periodNumber,
      isManual: true,
      updatedAt: new Date().toISOString(),
    };

    const errA = validateManualSlotChange({
      day: nextA.day,
      periodNumber: nextA.periodNumber,
      classLabel: nextA.classLabel,
      section: nextA.section,
      subject: nextA.subject,
      teacherId: nextA.teacherId,
      parallelGroupIndex: nextA.parallelGroupIndex,
      existingSlots: [...others, nextB],
      teachers,
      profile,
    }).filter((i) => i.severity === 'error');

    const errB = validateManualSlotChange({
      day: nextB.day,
      periodNumber: nextB.periodNumber,
      classLabel: nextB.classLabel,
      section: nextB.section,
      subject: nextB.subject,
      teacherId: nextB.teacherId,
      parallelGroupIndex: nextB.parallelGroupIndex,
      existingSlots: [...others, nextA],
      teachers,
      profile,
    }).filter((i) => i.severity === 'error');

    if (errA.length > 0 || errB.length > 0) {
      notify('error', errA[0]?.message ?? errB[0]?.message ?? 'Swap blocked by conflict.');
      setSwapFirstSlot(null);
      return;
    }

    await onReplaceAllSlots([...others, nextA, nextB]);
    setSwapFirstSlot(null);
    notify(
      'success',
      `Swapped ${SHORT_DAY_LABELS[nextB.day]} P${nextB.periodNumber} ↔ ${SHORT_DAY_LABELS[nextA.day]} P${nextA.periodNumber}`
    );
  };

  const parallelSubjectOptions = useMemo(() => {
    const clsSubj =
      classSubjects.find((cs) => cs.classLabel === selectedClass)?.subjects ?? [];
    return Array.from(new Set([...clsSubj, ...WB_INDIAN_SUBJECTS, ...customSubjects]));
  }, [classSubjects, selectedClass, customSubjects]);

  const handleSaveParallelSlot = async () => {
    if (!parallelTarget || !parallelTeacherId || !parallelSubject) return;
    const err = validateManualSlotChange({
      day: parallelTarget.day,
      periodNumber: parallelTarget.periodNumber,
      classLabel: selectedClass,
      section: selectedSection,
      subject: parallelSubject,
      teacherId: parallelTeacherId,
      parallelGroupIndex: 1,
      existingSlots: routineSlots,
      teachers,
      profile,
    }).filter((i) => i.severity === 'error');

    if (err.length > 0) {
      notify('error', err[0].message);
      return;
    }

    await onSaveSlot({
      id: `slot_${parallelTarget.day}_${parallelTarget.periodNumber}_${selectedClass}_${selectedSection}_p1`,
      day: parallelTarget.day,
      periodNumber: parallelTarget.periodNumber,
      classLabel: selectedClass,
      section: selectedSection,
      subject: parallelSubject,
      teacherId: parallelTeacherId,
      isManual: true,
      isLocked: false,
      parallelGroupIndex: 1,
      updatedAt: new Date().toISOString(),
    });
    setParallelTarget(null);
    notify('success', `Added parallel XI–XII subject (${parallelSubject}).`);
  };

  const lockedCount = routineSlots.filter((s) => s.isLocked).length;

  return (
    <div className="space-y-5">
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-display font-bold text-slate-900">
              Edit Routine, Lock Slots & Period Swapping
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tap Lock (🔒) to protect periods from Auto Routine regeneration · Tap Swap (⇄) on two cells to exchange periods cleanly
            </p>
          </div>
          <div className="text-xs font-bold bg-amber-50 border border-amber-200 text-amber-900 px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            <span>{lockedCount} Locked Slots</span>
          </div>
        </div>

        {/* View Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl max-w-md">
          <button
            type="button"
            onClick={() => {
              setViewMode('class');
              setSwapFirstSlot(null);
            }}
            className={`min-h-[40px] px-3 rounded-lg text-xs font-bold transition-colors ${
              viewMode === 'class' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Class-Wise Edit View
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('all-teachers');
              setSwapFirstSlot(null);
            }}
            className={`min-h-[40px] px-3 rounded-lg text-xs font-bold transition-colors ${
              viewMode === 'all-teachers'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            All-Teachers Routine List
          </button>
        </div>

        {notice && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-semibold border flex items-center gap-2 ${
              notice.type === 'success'
                ? 'bg-green-50 border-green-200 text-green-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice.text}</span>
          </div>
        )}

        {swapFirstSlot && (
          <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-amber-900">
            <span>
              Swap queued: {SHORT_DAY_LABELS[swapFirstSlot.day]} P{swapFirstSlot.periodNumber}{' '}
              ({swapFirstSlot.classLabel}-{swapFirstSlot.section} · {swapFirstSlot.subject}). Tap another period&apos;s ⇄ Swap button to complete.
            </span>
            <button
              type="button"
              onClick={() => setSwapFirstSlot(null)}
              className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-xs font-bold"
            >
              Cancel
            </button>
          </div>
        )}

        {viewMode === 'class' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {classLabels.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setSelectedClass(cls)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold ${
                    selectedClass === cls
                      ? 'bg-indigo-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Section:</span>
              {sectionLabels.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSelectedSection(sec)}
                  className={`min-h-[38px] min-w-[42px] px-3 py-1 rounded-xl text-xs font-bold border ${
                    selectedSection === sec
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {sec}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {DAYS_OF_WEEK.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setTeacherViewDay(d)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border ${
                  teacherViewDay === d
                    ? 'bg-indigo-700 text-white border-indigo-700'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Class-Wise Edit Grid */}
      {viewMode === 'class' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700">
                <th className="p-2.5 text-left font-bold border border-slate-200 w-24">
                  Day
                </th>
                {Array.from({ length: maxPeriods }, (_, i) => i + 1).map((p) => {
                  const timing = timingMap.get(p);
                  return (
                    <React.Fragment key={p}>
                      <th className="p-2 text-center font-bold border border-slate-200">
                        <div>Period {p}</div>
                        {timing && (
                          <div className="text-[10px] font-normal text-slate-500 tabular-nums">
                            {formatTime12Hour(timing.startTime)}
                          </div>
                        )}
                      </th>
                      {p === profile.tiffinAfterPeriod && tiffinRange && (
                        <th className="p-2 text-center font-bold border border-amber-200 bg-amber-50 text-amber-900 w-20">
                          Tiffin
                        </th>
                      )}
                    </React.Fragment>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {DAYS_OF_WEEK.map((day) => {
                const dayMax = profile.dayPeriods[day] ?? 0;
                return (
                  <tr key={day}>
                    <td className="p-2.5 font-bold text-slate-800 border border-slate-200 bg-slate-50">
                      {SHORT_DAY_LABELS[day]}
                    </td>
                    {Array.from({ length: maxPeriods }, (_, i) => i + 1).map((p) => {
                      const cellSlots = routineSlots
                        .filter(
                          (s) =>
                            s.day === day &&
                            s.periodNumber === p &&
                            s.classLabel === selectedClass &&
                            s.section === selectedSection
                        )
                        .sort(
                          (a, b) =>
                            (a.parallelGroupIndex ?? 0) - (b.parallelGroupIndex ?? 0)
                        );
                      return (
                        <React.Fragment key={p}>
                          <td className="p-2 border border-slate-200 text-center align-top">
                            {p > dayMax ? (
                              <span className="text-slate-300">—</span>
                            ) : cellSlots.length === 0 ? (
                              <span className="text-slate-400">Free</span>
                            ) : (
                              <div className="space-y-1.5">
                                {cellSlots.map((slot) => {
                                  const t = teacherMap.get(slot.teacherId);
                                  const isQueued = swapFirstSlot?.id === slot.id;
                                  return (
                                    <div
                                      key={slot.id}
                                      className={`rounded-xl border p-2 ${
                                        isQueued
                                          ? 'bg-amber-50 border-amber-500'
                                          : slot.isLocked
                                            ? 'bg-amber-50/40 border-amber-300'
                                            : 'bg-slate-50 border-slate-200'
                                      }`}
                                    >
                                      <div className="font-bold text-slate-900">
                                        {slot.subject}
                                      </div>
                                      <div
                                        className="text-[11px] font-semibold mt-0.5"
                                        style={{ color: t?.colorHex ?? '#334155' }}
                                      >
                                        {t?.name ?? 'Teacher'}
                                      </div>
                                      <div className="mt-1.5 flex items-center justify-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => onToggleSlotLock(slot.id)}
                                          className={`px-2 py-1 rounded-lg text-[10px] font-bold border inline-flex items-center gap-1 ${
                                            slot.isLocked
                                              ? 'bg-amber-600 text-white border-amber-600'
                                              : 'bg-white text-slate-600 border-slate-300'
                                          }`}
                                          title={slot.isLocked ? 'Unlock slot' : 'Lock slot'}
                                        >
                                          {slot.isLocked ? (
                                            <Lock className="w-3 h-3" />
                                          ) : (
                                            <Unlock className="w-3 h-3" />
                                          )}
                                          <span>{slot.isLocked ? 'Locked' : 'Lock'}</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleSwapClick(slot)}
                                          className="px-2 py-1 rounded-lg text-[10px] font-bold border bg-white text-indigo-700 border-indigo-200 inline-flex items-center gap-1"
                                          title="Swap period"
                                        >
                                          <ArrowLeftRight className="w-3 h-3" />
                                          <span>Swap</span>
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}

                                {isClassXIToXII(selectedClass) && cellSlots.length === 1 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setParallelTarget({ day, periodNumber: p });
                                      setParallelSubject(
                                        parallelSubjectOptions[0] ?? 'Computer Science/Application'
                                      );
                                      setParallelTeacherId(teachers[0]?.id ?? '');
                                    }}
                                    className="w-full py-1 rounded-lg border border-dashed border-indigo-300 text-[10px] font-bold text-indigo-700 hover:bg-indigo-50 inline-flex items-center justify-center gap-1"
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>Parallel XI–XII</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                          {p === profile.tiffinAfterPeriod && tiffinRange && (
                            <td className="p-2 border border-amber-200 bg-amber-50/50 text-center text-[10px]">
                              Break
                            </td>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {/* All-Teachers Routine List View */}
      {viewMode === 'all-teachers' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700">
                <th className="p-2.5 text-left font-bold border border-slate-200 w-44">
                  Teacher ({teacherViewDay})
                </th>
                {Array.from(
                  { length: profile.dayPeriods[teacherViewDay] ?? 7 },
                  (_, i) => i + 1
                ).map((p) => {
                  const timing = timingMap.get(p);
                  return (
                    <React.Fragment key={p}>
                      <th className="p-2 text-center font-bold border border-slate-200">
                        <div>P{p}</div>
                        {timing && (
                          <div className="text-[10px] font-normal text-slate-500 tabular-nums">
                            {formatTime12Hour(timing.startTime)}
                          </div>
                        )}
                      </th>
                      {p === profile.tiffinAfterPeriod && tiffinRange && (
                        <th className="p-2 text-center font-bold border border-amber-200 bg-amber-50 text-amber-900">
                          Tiffin
                        </th>
                      )}
                    </React.Fragment>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {teachers.map((teacher) => (
                <tr key={teacher.id} className="hover:bg-slate-50/50">
                  <td className="p-2.5 border border-slate-200 bg-slate-50">
                    <div
                      className="font-bold truncate"
                      style={{ color: teacher.colorHex }}
                    >
                      {teacher.name}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {teacher.role} · {teacher.appointmentSubject}
                    </div>
                  </td>
                  {Array.from(
                    { length: profile.dayPeriods[teacherViewDay] ?? 7 },
                    (_, i) => i + 1
                  ).map((p) => {
                    const slot = routineSlots.find(
                      (s) =>
                        s.day === teacherViewDay &&
                        s.periodNumber === p &&
                        s.teacherId === teacher.id
                    );
                    const isQueued = slot && swapFirstSlot?.id === slot.id;
                    return (
                      <React.Fragment key={p}>
                        <td className="p-1.5 border border-slate-200 text-center">
                          {slot ? (
                            <div
                              className={`rounded-xl border p-1.5 ${
                                isQueued
                                  ? 'bg-amber-50 border-amber-500'
                                  : slot.isLocked
                                    ? 'bg-amber-50/40 border-amber-300'
                                    : 'bg-white border-slate-200'
                              }`}
                            >
                              <div className="font-bold text-slate-900">
                                {slot.classLabel}-{slot.section}
                              </div>
                              <div className="text-[11px] text-indigo-700 font-semibold">
                                {slot.subject}
                              </div>
                              <div className="mt-1 flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onToggleSlotLock(slot.id)}
                                  className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                  title="Toggle lock"
                                >
                                  {slot.isLocked ? (
                                    <Lock className="w-3 h-3 text-amber-600" />
                                  ) : (
                                    <Unlock className="w-3 h-3" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSwapClick(slot)}
                                  className="p-1 rounded border border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                                  title="Swap period"
                                >
                                  <ArrowLeftRight className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">Free</span>
                          )}
                        </td>
                        {p === profile.tiffinAfterPeriod && tiffinRange && (
                          <td className="p-1.5 border border-amber-200 bg-amber-50/50 text-center text-[10px]">
                            Break
                          </td>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Parallel XI–XII Modal */}
      {parallelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setParallelTarget(null)}
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl p-5 shadow-xl space-y-4">
            <h3 className="text-base font-display font-bold text-slate-900">
              Add Parallel Class XI–XII Subject ({SHORT_DAY_LABELS[parallelTarget.day]} P
              {parallelTarget.periodNumber})
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Parallel Subject
                </label>
                <select
                  value={parallelSubject}
                  onChange={(e) => setParallelSubject(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
                >
                  {parallelSubjectOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Teacher
                </label>
                <select
                  value={parallelTeacherId}
                  onChange={(e) => setParallelTeacherId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.appointmentSubject})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setParallelTarget(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveParallelSlot}
                className="min-h-[42px] px-4 rounded-xl bg-indigo-700 text-white text-xs font-bold"
              >
                Save Parallel Slot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
