import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Lock,
  Sparkles,
  Trash2,
  Wand2,
  X,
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
  RoutineSettings,
  RoutineSlot,
  RoutineValidationIssue,
  SchoolProfile,
  Teacher,
} from '../types/school';
import { generateAutoRoutine } from '../utils/routineGenerator';
import { validateManualSlotChange } from '../utils/routineValidator';

interface ManualRoutineViewProps {
  profile: SchoolProfile;
  teachers: Teacher[];
  classSubjects: ClassSubjectConfig[];
  customSubjects: string[];
  routineSlots: RoutineSlot[];
  routineSettings: RoutineSettings;
  onSaveSlot: (slot: RoutineSlot) => Promise<void>;
  onDeleteSlot: (
    day: DayOfWeek,
    periodNumber: number,
    classLabel: string,
    section: string,
    parallelGroupIndex?: number
  ) => Promise<void>;
  onReplaceAllSlots: (slots: RoutineSlot[]) => Promise<void>;
}

export const ManualRoutineView: React.FC<ManualRoutineViewProps> = ({
  profile,
  teachers,
  classSubjects,
  customSubjects,
  routineSlots,
  routineSettings,
  onSaveSlot,
  onDeleteSlot,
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

  const [gridMode, setGridMode] = useState<'class' | 'teacher'>('class');
  const [selectedClass, setSelectedClass] = useState(classLabels[0] ?? 'Class V');
  const [selectedSection, setSelectedSection] = useState(sectionLabels[0] ?? 'A');
  const [selectedTeacherId, setSelectedTeacherId] = useState(teachers[0]?.id ?? '');

  // Quick Swap state
  const [swapMode, setSwapMode] = useState(false);
  const [swapFirstSlot, setSwapFirstSlot] = useState<RoutineSlot | null>(null);

  const [editingCell, setEditingCell] = useState<{
    day: DayOfWeek;
    periodNumber: number;
    classLabel: string;
    section: string;
    parallelGroupIndex: number;
  } | null>(null);
  const [cellSubject, setCellSubject] = useState('');
  const [cellTeacherId, setCellTeacherId] = useState('');
  const [saveNotice, setSaveNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const maxPeriods = Math.max(...Object.values(profile.dayPeriods), 7);
  const tiffinRange = getTiffinTimeRange(profile);
  const timingMap = new Map(profile.periodTimings.map((pt) => [pt.periodNumber, pt]));

  const activeTeacher =
    teachers.find((t) => t.id === selectedTeacherId) ?? teachers[0] ?? null;

  const availableSubjects = useMemo(() => {
    const targetClass = editingCell?.classLabel ?? selectedClass;
    const clsSubj =
      classSubjects.find((cs) => cs.classLabel === targetClass)?.subjects ?? [];
    return Array.from(new Set([...clsSubj, ...WB_INDIAN_SUBJECTS, ...customSubjects]));
  }, [classSubjects, editingCell, selectedClass, customSubjects]);

  const validationIssues: RoutineValidationIssue[] = useMemo(() => {
    if (!editingCell || !cellSubject || !cellTeacherId) return [];
    return validateManualSlotChange({
      day: editingCell.day,
      periodNumber: editingCell.periodNumber,
      classLabel: editingCell.classLabel,
      section: editingCell.section,
      subject: cellSubject,
      teacherId: cellTeacherId,
      parallelGroupIndex: editingCell.parallelGroupIndex,
      existingSlots: routineSlots,
      teachers,
      profile,
    });
  }, [editingCell, cellSubject, cellTeacherId, routineSlots, teachers, profile]);

  const hardErrors = validationIssues.filter((i) => i.severity === 'error');
  const warnings = validationIssues.filter((i) => i.severity === 'warning');

  const notify = (type: 'success' | 'error', text: string) => {
    setSaveNotice({ type, text });
    setTimeout(() => setSaveNotice(null), 3000);
  };

  const openClassCellEditor = (
    day: DayOfWeek,
    periodNumber: number,
    parallelGroupIndex = 0
  ) => {
    const existing = routineSlots.find(
      (s) =>
        s.day === day &&
        s.periodNumber === periodNumber &&
        s.classLabel === selectedClass &&
        s.section === selectedSection &&
        (s.parallelGroupIndex ?? 0) === parallelGroupIndex
    );

    if (swapMode) {
      if (!existing) {
        notify('error', 'Select an assigned period cell first to swap.');
        return;
      }
      if (!swapFirstSlot) {
        setSwapFirstSlot(existing);
        return;
      }
      void performTwoPeriodSwap(swapFirstSlot, existing);
      return;
    }

    setCellSubject(existing?.subject ?? availableSubjects[0] ?? 'Bengali');
    setCellTeacherId(existing?.teacherId ?? teachers[0]?.id ?? '');
    setEditingCell({
      day,
      periodNumber,
      classLabel: selectedClass,
      section: selectedSection,
      parallelGroupIndex,
    });
  };

  const openTeacherCellEditor = (day: DayOfWeek, periodNumber: number) => {
    if (!activeTeacher) return;
    const existing = routineSlots.find(
      (s) =>
        s.day === day &&
        s.periodNumber === periodNumber &&
        s.teacherId === activeTeacher.id
    );

    if (swapMode) {
      if (!existing) {
        notify('error', 'Tap one of the teacher’s assigned periods to swap.');
        return;
      }
      if (!swapFirstSlot) {
        setSwapFirstSlot(existing);
        return;
      }
      void performTwoPeriodSwap(swapFirstSlot, existing);
      return;
    }

    if (existing) {
      setCellSubject(existing.subject);
      setCellTeacherId(existing.teacherId);
      setEditingCell({
        day,
        periodNumber,
        classLabel: existing.classLabel,
        section: existing.section,
        parallelGroupIndex: existing.parallelGroupIndex ?? 0,
      });
    } else {
      setCellSubject(activeTeacher.appointmentSubject || availableSubjects[0] || 'Bengali');
      setCellTeacherId(activeTeacher.id);
      setEditingCell({
        day,
        periodNumber,
        classLabel: selectedClass,
        section: selectedSection,
        parallelGroupIndex: 0,
      });
    }
  };

  const performTwoPeriodSwap = async (slotA: RoutineSlot, slotB: RoutineSlot) => {
    if (slotA.id === slotB.id) {
      setSwapFirstSlot(null);
      return;
    }
    const others = routineSlots.filter((s) => s.id !== slotA.id && s.id !== slotB.id);
    const swappedA: RoutineSlot = {
      ...slotA,
      day: slotB.day,
      periodNumber: slotB.periodNumber,
      isManual: true,
      updatedAt: new Date().toISOString(),
    };
    const swappedB: RoutineSlot = {
      ...slotB,
      day: slotA.day,
      periodNumber: slotA.periodNumber,
      isManual: true,
      updatedAt: new Date().toISOString(),
    };

    const issuesA = validateManualSlotChange({
      day: swappedA.day,
      periodNumber: swappedA.periodNumber,
      classLabel: swappedA.classLabel,
      section: swappedA.section,
      subject: swappedA.subject,
      teacherId: swappedA.teacherId,
      parallelGroupIndex: swappedA.parallelGroupIndex,
      existingSlots: [...others, swappedB],
      teachers,
      profile,
    }).filter((i) => i.severity === 'error');

    const issuesB = validateManualSlotChange({
      day: swappedB.day,
      periodNumber: swappedB.periodNumber,
      classLabel: swappedB.classLabel,
      section: swappedB.section,
      subject: swappedB.subject,
      teacherId: swappedB.teacherId,
      parallelGroupIndex: swappedB.parallelGroupIndex,
      existingSlots: [...others, swappedA],
      teachers,
      profile,
    }).filter((i) => i.severity === 'error');

    if (issuesA.length > 0 || issuesB.length > 0) {
      notify('error', issuesA[0]?.message ?? issuesB[0]?.message ?? 'Swap causes a rule conflict.');
      setSwapFirstSlot(null);
      return;
    }

    await onReplaceAllSlots([...others, swappedA, swappedB]);
    setSwapFirstSlot(null);
    setSwapMode(false);
    notify(
      'success',
      `Swapped ${SHORT_DAY_LABELS[slotA.day]} P${slotA.periodNumber} ↔ ${SHORT_DAY_LABELS[slotB.day]} P${slotB.periodNumber}.`
    );
  };

  const handleOneClickAutoBalance = async () => {
    const lockedAndManual = routineSlots.filter((s) => s.isLocked || s.isManual);
    const result = generateAutoRoutine(
      profile,
      teachers,
      classSubjects,
      routineSettings,
      lockedAndManual
    );
    await onReplaceAllSlots(result.slots);
    notify(
      'success',
      `Auto-Balanced ${result.stats.totalSlotsFilled} slots across all teachers while keeping locked/manual slots.`
    );
  };

  const handleSaveCell = async () => {
    if (!editingCell || !cellSubject || !cellTeacherId) return;
    if (hardErrors.length > 0) return;

    await onSaveSlot({
      id: `slot_${editingCell.day}_${editingCell.periodNumber}_${editingCell.classLabel}_${editingCell.section}_p${editingCell.parallelGroupIndex}`,
      day: editingCell.day,
      periodNumber: editingCell.periodNumber,
      classLabel: editingCell.classLabel,
      section: editingCell.section,
      subject: cellSubject,
      teacherId: cellTeacherId,
      isManual: true,
      isLocked: false,
      parallelGroupIndex: editingCell.parallelGroupIndex,
      updatedAt: new Date().toISOString(),
    });
    setEditingCell(null);
    notify(
      'success',
      `Saved ${editingCell.classLabel}-${editingCell.section} · ${SHORT_DAY_LABELS[editingCell.day]} P${editingCell.periodNumber}`
    );
  };

  const handleClearCell = async () => {
    if (!editingCell) return;
    await onDeleteSlot(
      editingCell.day,
      editingCell.periodNumber,
      editingCell.classLabel,
      editingCell.section,
      editingCell.parallelGroupIndex
    );
    setEditingCell(null);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-display font-bold text-slate-900">
              Manual Routine Editor
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Switch between Class-wise & Teacher-wise grids · One-tap conflict fix · Quick Swap & Auto-Balance
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSwapMode((v) => !v);
                setSwapFirstSlot(null);
              }}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 ${
                swapMode
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{swapMode ? 'Cancel Swap' : 'Quick Two-Period Swap'}</span>
            </button>
            <button
              type="button"
              onClick={handleOneClickAutoBalance}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>One-Click Auto-Balance</span>
            </button>
          </div>
        </div>

        {saveNotice && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-semibold border flex items-center gap-2 ${
              saveNotice.type === 'success'
                ? 'text-green-800 bg-green-50 border-green-200'
                : 'text-red-800 bg-red-50 border-red-200'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{saveNotice.text}</span>
          </div>
        )}

        {swapMode && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-semibold text-amber-900">
            {swapFirstSlot
              ? `Selected Slot 1: ${SHORT_DAY_LABELS[swapFirstSlot.day]} P${swapFirstSlot.periodNumber} (${swapFirstSlot.subject}). Now tap Slot 2 to swap!`
              : 'Swap Mode Active: Tap the first period cell you want to swap.'}
          </div>
        )}

        {/* Mode Switcher: Class-wise vs Teacher-wise */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl max-w-xs">
          <button
            type="button"
            onClick={() => {
              setGridMode('class');
              setSwapFirstSlot(null);
            }}
            className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
              gridMode === 'class' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Class-Wise Grid
          </button>
          <button
            type="button"
            onClick={() => {
              setGridMode('teacher');
              setSwapFirstSlot(null);
            }}
            className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
              gridMode === 'teacher' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Teacher-Wise Grid
          </button>
        </div>

        {gridMode === 'class' ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {classLabels.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setSelectedClass(cls)}
                  className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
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
              <span className="text-xs font-semibold text-slate-500 mr-1">Section:</span>
              {sectionLabels.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSelectedSection(sec)}
                  className={`min-h-[40px] min-w-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                    selectedSection === sec
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {sec}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Select Teacher:</span>
            <select
              value={activeTeacher?.id ?? ''}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.role} · {t.appointmentSubject})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Ready-Made Timetable Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-xs">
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
                        <div>Tiffin</div>
                        <div className="text-[10px] font-normal tabular-nums">
                          {formatTime12Hour(tiffinRange.start)}
                        </div>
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
                    const disabled = p > dayMax;

                    if (gridMode === 'teacher' && activeTeacher) {
                      const slot = routineSlots.find(
                        (s) =>
                          s.day === day &&
                          s.periodNumber === p &&
                          s.teacherId === activeTeacher.id
                      );
                      const isSwapSelected = swapFirstSlot?.id === slot?.id;
                      return (
                        <React.Fragment key={p}>
                          <td className="p-1.5 border border-slate-200 text-center align-middle">
                            {disabled ? (
                              <span className="text-slate-300">—</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openTeacherCellEditor(day, p)}
                                className={`w-full min-h-[58px] px-2 py-1.5 rounded-xl border text-center transition-colors flex flex-col items-center justify-center ${
                                  isSwapSelected
                                    ? 'bg-amber-100 border-amber-600'
                                    : slot
                                      ? 'bg-slate-50 border-slate-200 hover:border-indigo-500'
                                      : 'bg-white border-dashed border-slate-300 hover:border-indigo-500 text-slate-400'
                                }`}
                              >
                                {slot ? (
                                  <>
                                    <span className="font-bold text-slate-900 leading-tight">
                                      {slot.classLabel}-{slot.section}
                                    </span>
                                    <span className="text-[11px] font-semibold text-indigo-700 mt-0.5">
                                      {slot.subject}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-[11px] font-medium">+ Assign</span>
                                )}
                              </button>
                            )}
                          </td>
                          {p === profile.tiffinAfterPeriod && tiffinRange && (
                            <td className="p-2 border border-amber-200 bg-amber-50/60 text-center text-[10px] font-semibold text-amber-800">
                              Break
                            </td>
                          )}
                        </React.Fragment>
                      );
                    }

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
                    const primarySlot = cellSlots[0];
                    const isSwapSelected =
                      primarySlot && swapFirstSlot?.id === primarySlot.id;

                    return (
                      <React.Fragment key={p}>
                        <td className="p-1.5 border border-slate-200 text-center align-middle">
                          {disabled ? (
                            <span className="text-slate-300">—</span>
                          ) : (
                            <div className="space-y-1">
                              <button
                                type="button"
                                onClick={() => openClassCellEditor(day, p, 0)}
                                className={`w-full min-h-[58px] px-2 py-1.5 rounded-xl border text-center transition-colors flex flex-col items-center justify-center ${
                                  isSwapSelected
                                    ? 'bg-amber-100 border-amber-600'
                                    : primarySlot
                                      ? 'bg-slate-50 border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/40'
                                      : 'bg-white border-dashed border-slate-300 hover:border-indigo-500 text-slate-400'
                                }`}
                              >
                                {primarySlot ? (
                                  <>
                                    <span className="font-bold text-slate-900 leading-tight inline-flex items-center gap-1">
                                      <span>{primarySlot.subject}</span>
                                      {primarySlot.isLocked && (
                                        <Lock className="w-3 h-3 text-amber-600" />
                                      )}
                                    </span>
                                    <span
                                      className="text-[11px] font-semibold mt-0.5 leading-tight"
                                      style={{
                                        color:
                                          teacherMap.get(primarySlot.teacherId)?.colorHex ??
                                          '#334155',
                                      }}
                                    >
                                      {teacherMap.get(primarySlot.teacherId)?.name ?? ''}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-[11px] font-medium">+ Assign</span>
                                )}
                              </button>

                              {/* Parallel subject slot for Class XI-XII */}
                              {isClassXIToXII(selectedClass) && primarySlot && (
                                <button
                                  type="button"
                                  onClick={() => openClassCellEditor(day, p, 1)}
                                  className="w-full min-h-[30px] px-1.5 py-1 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/40 text-[10px] font-semibold text-indigo-800 hover:bg-indigo-100"
                                >
                                  {cellSlots[1]
                                    ? `${cellSlots[1].subject} (${teacherMap.get(cellSlots[1].teacherId)?.name ?? ''})`
                                    : '+ Parallel XI–XII'}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                        {p === profile.tiffinAfterPeriod && tiffinRange && (
                          <td className="p-2 border border-amber-200 bg-amber-50/60 text-center text-[10px] font-semibold text-amber-800">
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
      </div>

      {/* Cell Editor Modal with Red Validation & One-Tap Fix Suggestions */}
      {editingCell && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Timetable Cell"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setEditingCell(null)}
          />
          <div className="relative z-10 w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-indigo-700">
                  {editingCell.classLabel} - Section {editingCell.section} · {editingCell.day}{' '}
                  Period {editingCell.periodNumber}
                  {editingCell.parallelGroupIndex > 0 ? ' (Parallel Elective)' : ''}
                </div>
                <h3 className="text-lg font-display font-bold text-slate-900">
                  Assign Subject & Teacher
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {gridMode === 'teacher' && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Class
                    </label>
                    <select
                      value={editingCell.classLabel}
                      onChange={(e) =>
                        setEditingCell({ ...editingCell, classLabel: e.target.value })
                      }
                      className="w-full min-h-[42px] px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                    >
                      {classLabels.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Section
                    </label>
                    <select
                      value={editingCell.section}
                      onChange={(e) =>
                        setEditingCell({ ...editingCell, section: e.target.value })
                      }
                      className="w-full min-h-[42px] px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                    >
                      {sectionLabels.map((s) => (
                        <option key={s} value={s}>
                          Sec {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Subject
                </label>
                <select
                  value={cellSubject}
                  onChange={(e) => setCellSubject(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  {availableSubjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Teacher
                </label>
                <select
                  value={cellTeacherId}
                  onChange={(e) => setCellTeacherId(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.role} · {t.appointmentSubject} · {t.stream})
                    </option>
                  ))}
                </select>
              </div>

              {/* RED Rule Violation Errors + One-Tap Fix Suggestion */}
              {hardErrors.length > 0 && (
                <div className="rounded-2xl bg-red-50 border-2 border-red-600 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-red-700 uppercase tracking-wide">
                    <AlertOctagon className="w-4 h-4 shrink-0" />
                    <span>Rule Conflict Detected — Cannot Save</span>
                  </div>
                  <ul className="space-y-2 text-xs font-semibold text-red-800">
                    {hardErrors.map((err) => (
                      <li key={err.code} className="space-y-1.5">
                        <div>{err.message}</div>
                        {err.fixSuggestion?.teacherId && (
                          <button
                            type="button"
                            onClick={() => setCellTeacherId(err.fixSuggestion!.teacherId!)}
                            className="min-h-[36px] px-3 py-1 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                            <span>One-Tap Fix: {err.fixSuggestion.label}</span>
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {warnings.length > 0 && (
                <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Rule Advisory</span>
                  </div>
                  <ul className="space-y-1 text-xs text-amber-800">
                    {warnings.map((w) => (
                      <li key={w.code}>{w.message}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 pb-safe flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleClearCell}
                className="min-h-[46px] px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold flex items-center gap-1.5 hover:bg-red-100"
              >
                <Trash2 className="w-4 h-4" />
                <span>Clear Slot</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCell(null)}
                  className="min-h-[46px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={hardErrors.length > 0 || !cellTeacherId || !cellSubject}
                  onClick={handleSaveCell}
                  className="min-h-[46px] px-5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-bold disabled:opacity-45"
                >
                  Save Slot
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
