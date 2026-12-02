import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCog,
  CheckCircle2,
  Edit3,
  Lock,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DAYS_OF_WEEK,
  SHORT_DAY_LABELS,
  WB_INDIAN_SUBJECTS,
  formatTime12Hour,
  generateClassLabels,
  generateSectionLabels,
  getTiffinTimeRange,
  isClassVToX,
} from '../constants/schoolConstants';
import type {
  ClassSubjectConfig,
  DayOfWeek,
  DrawerPage,
  RoutineSettings,
  RoutineSlot,
  SchoolProfile,
  Teacher,
} from '../types/school';
import { generateAutoRoutine } from '../utils/routineGenerator';

interface AutoRoutineViewProps {
  profile: SchoolProfile;
  teachers: Teacher[];
  classSubjects: ClassSubjectConfig[];
  customSubjects: string[];
  routineSlots: RoutineSlot[];
  settings: RoutineSettings;
  onSaveGeneratedRoutine: (
    slots: RoutineSlot[],
    updatedSettings: RoutineSettings
  ) => Promise<void>;
  onNavigate: (page: DrawerPage) => void;
}

export const AutoRoutineView: React.FC<AutoRoutineViewProps> = ({
  profile,
  teachers,
  classSubjects,
  customSubjects,
  routineSlots,
  settings,
  onSaveGeneratedRoutine,
  onNavigate,
}) => {
  const [allowSportsVX, setAllowSportsVX] = useState(settings.allowSportsVX);
  const [allowComputerVX, setAllowComputerVX] = useState(settings.allowComputerVX);
  const [allowDrawingVX, setAllowDrawingVX] = useState(settings.allowDrawingVX);
  const [generating, setGenerating] = useState(false);
  const [warnings, setWarnings] = useState<string[]>(settings.warnings ?? []);
  const [generatedBanner, setGeneratedBanner] = useState('');

  const classLabels = useMemo(
    () => generateClassLabels(profile.totalClasses, profile.startClassNumber),
    [profile.totalClasses, profile.startClassNumber]
  );
  const sectionLabels = useMemo(
    () => generateSectionLabels(profile.sectionsPerClass),
    [profile.sectionsPerClass]
  );

  // Pre-generation lock prompt state
  const [showPreLockPanel, setShowPreLockPanel] = useState(false);
  const [keepExistingLocks, setKeepExistingLocks] = useState(true);
  const [preLockedDrafts, setPreLockedDrafts] = useState<RoutineSlot[]>([]);
  const [lockTeacherId, setLockTeacherId] = useState(teachers[0]?.id ?? '');
  const [lockClass, setLockClass] = useState(classLabels[0] ?? 'Class V');
  const [lockSection, setLockSection] = useState(sectionLabels[0] ?? 'A');
  const [lockDay, setLockDay] = useState<DayOfWeek>('Monday');
  const [lockPeriod, setLockPeriod] = useState(1);
  const [lockSubject, setLockSubject] = useState('Bengali');

  const [previewClass, setPreviewClass] = useState(classLabels[0] ?? 'Class V');
  const [previewSection, setPreviewSection] = useState(sectionLabels[0] ?? 'A');

  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const maxPeriods = Math.max(...Object.values(profile.dayPeriods), 7);
  const tiffinRange = getTiffinTimeRange(profile);
  const timingMap = new Map(profile.periodTimings.map((pt) => [pt.periodNumber, pt]));

  const existingLockedSlots = useMemo(
    () => routineSlots.filter((s) => s.isLocked),
    [routineSlots]
  );

  const lockSubjectChoices = useMemo(() => {
    const clsSubj =
      classSubjects.find((cs) => cs.classLabel === lockClass)?.subjects ?? [];
    return Array.from(new Set([...clsSubj, ...WB_INDIAN_SUBJECTS, ...customSubjects]));
  }, [classSubjects, lockClass, customSubjects]);

  const handleAddPreLock = () => {
    if (!lockTeacherId || !lockSubject) return;
    const newSlot: RoutineSlot = {
      id: `locked_${lockDay}_${lockPeriod}_${lockClass}_${lockSection}_${Date.now()}`,
      day: lockDay,
      periodNumber: lockPeriod,
      classLabel: lockClass,
      section: lockSection,
      subject: lockSubject,
      teacherId: lockTeacherId,
      isManual: true,
      isLocked: true,
      parallelGroupIndex: 0,
      updatedAt: new Date().toISOString(),
    };
    setPreLockedDrafts((prev) => [
      ...prev.filter(
        (p) =>
          !(
            p.day === lockDay &&
            p.periodNumber === lockPeriod &&
            p.classLabel === lockClass &&
            p.section === lockSection
          )
      ),
      newSlot,
    ]);
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setGeneratedBanner('');
    try {
      const nextSettings: RoutineSettings = {
        ...settings,
        allowSportsVX,
        allowComputerVX,
        allowDrawingVX,
        lastGeneratedAt: new Date().toISOString(),
        warnings: [],
      };

      const combinedLocks: RoutineSlot[] = [];
      const seenKey = new Set<string>();
      for (const draft of preLockedDrafts) {
        const key = `${draft.day}|${draft.periodNumber}|${draft.classLabel}|${draft.section}`;
        seenKey.add(key);
        combinedLocks.push(draft);
      }
      if (keepExistingLocks) {
        for (const ex of existingLockedSlots) {
          const key = `${ex.day}|${ex.periodNumber}|${ex.classLabel}|${ex.section}`;
          if (!seenKey.has(key)) {
            seenKey.add(key);
            combinedLocks.push(ex);
          }
        }
      }

      const result = generateAutoRoutine(
        profile,
        teachers,
        classSubjects,
        nextSettings,
        combinedLocks
      );
      nextSettings.warnings = result.warnings;
      setWarnings(result.warnings);
      await onSaveGeneratedRoutine(result.slots, nextSettings);
      setPreLockedDrafts([]);
      setGeneratedBanner(
        `Generated ${result.stats.totalSlotsFilled} of ${result.stats.totalTargetSlots} periods (${combinedLocks.length} locked slots preserved) and saved to local SQLite.`
      );
    } finally {
      setGenerating(false);
    }
  };

  const teacherLoads = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of routineSlots) {
      counts.set(s.teacherId, (counts.get(s.teacherId) ?? 0) + 1);
    }
    return teachers.map((t) => ({
      teacher: t,
      weeklyCount: counts.get(t.id) ?? 0,
    }));
  }, [teachers, routineSlots]);

  // Live Class V–X Activity Checklist Indicator
  const activityChecklist = useMemo(() => {
    const vxClasses = classLabels.filter(isClassVToX);
    if (vxClasses.length === 0 || routineSlots.length === 0) return [];
    return vxClasses.flatMap((cls) =>
      sectionLabels.map((sec) => {
        const secSlots = routineSlots.filter(
          (s) => s.classLabel === cls && s.section === sec
        );
        const hasSports = secSlots.some(
          (s) =>
            s.subject.toLowerCase().includes('physical education') ||
            s.subject.toLowerCase().includes('sports')
        );
        const hasComputer = secSlots.some((s) =>
          s.subject.toLowerCase().includes('computer')
        );
        const hasDrawing = secSlots.some(
          (s) =>
            s.subject.toLowerCase().includes('drawing') ||
            s.subject.toLowerCase().includes('art')
        );
        return { cls, sec, hasSports, hasComputer, hasDrawing };
      })
    );
  }, [classLabels, sectionLabels, routineSlots]);

  return (
    <div className="space-y-5">
      {/* Controls & Class V–X Activity Permissions */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-display font-bold text-slate-900">
              Auto Routine Maker
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Balances weekly & daily teacher load, prevents 3 consecutive periods, places core subjects before Tiffin, and preserves locked slots
            </p>
          </div>

          <button
            type="button"
            disabled={generating || teachers.length === 0}
            onClick={handleGenerate}
            className="min-h-[48px] px-5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
          >
            <CalendarCog className="w-4 h-4" />
            <span>{generating ? 'Generating Routine...' : 'Generate Auto Routine'}</span>
          </button>
        </div>

        {teachers.length === 0 && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs font-semibold text-red-800">
              Add at least one teacher in Teacher Information before running Auto Routine Maker.
            </div>
            <button
              type="button"
              onClick={() => onNavigate('teachers')}
              className="min-h-[40px] px-4 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold shrink-0"
            >
              Add Teachers
            </button>
          </div>
        )}

        {/* Pre-Generation Lock Prompt */}
        <div className="rounded-2xl bg-indigo-50/60 border border-indigo-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-700" />
              <span className="text-xs font-bold text-indigo-950">
                Pre-Generation Teacher / Subject Slot Lock (Optional)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowPreLockPanel((v) => !v)}
              className="min-h-[36px] px-3 py-1 rounded-lg bg-white border border-indigo-300 text-indigo-800 text-xs font-bold"
            >
              {showPreLockPanel ? 'Hide Lock Builder' : '+ Lock Specific Period'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-indigo-900">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={keepExistingLocks}
                onChange={(e) => setKeepExistingLocks(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-700"
              />
              <span>
                Keep existing locked slots from Edit Routine ({existingLockedSlots.length} locked)
              </span>
            </label>
          </div>

          {showPreLockPanel && teachers.length > 0 && (
            <div className="bg-white rounded-xl border border-indigo-200 p-3 space-y-2.5">
              <div className="text-[11px] font-semibold text-slate-600">
                Want to fix any Teacher, Class, Day, Period & Subject before auto-generation? Add below:
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <select
                  value={lockTeacherId}
                  onChange={(e) => setLockTeacherId(e.target.value)}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <select
                  value={lockClass}
                  onChange={(e) => setLockClass(e.target.value)}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                >
                  {classLabels.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={lockSection}
                  onChange={(e) => setLockSection(e.target.value)}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                >
                  {sectionLabels.map((s) => (
                    <option key={s} value={s}>
                      Sec {s}
                    </option>
                  ))}
                </select>
                <select
                  value={lockDay}
                  onChange={(e) => setLockDay(e.target.value as DayOfWeek)}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                >
                  {DAYS_OF_WEEK.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  value={lockPeriod}
                  onChange={(e) => setLockPeriod(Number(e.target.value))}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                >
                  {Array.from({ length: maxPeriods }, (_, i) => i + 1).map((p) => (
                    <option key={p} value={p}>
                      Period {p}
                    </option>
                  ))}
                </select>
                <select
                  value={lockSubject}
                  onChange={(e) => setLockSubject(e.target.value)}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                >
                  {lockSubjectChoices.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={handleAddPreLock}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Pre-Locked Slot</span>
              </button>
            </div>
          )}

          {preLockedDrafts.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {preLockedDrafts.map((slot) => (
                <div
                  key={slot.id}
                  className="rounded-lg bg-white border border-indigo-300 px-2.5 py-1.5 text-xs flex items-center gap-2"
                >
                  <Lock className="w-3 h-3 text-amber-600" />
                  <span className="font-semibold">
                    {SHORT_DAY_LABELS[slot.day]} P{slot.periodNumber} · {slot.classLabel}-
                    {slot.section} · {slot.subject} (
                    {teacherMap.get(slot.teacherId)?.name ?? 'Teacher'})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPreLockedDrafts((prev) => prev.filter((p) => p.id !== slot.id))
                    }
                    className="text-red-600 hover:text-red-800"
                    aria-label="Remove pre-locked slot"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Admin Permission Toggles for Class V–X Activities */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
          <div className="text-xs font-bold text-slate-800">
            Class V – Class X Weekly Activity Permissions (1 day/week each when enabled)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="min-h-[44px] flex items-center gap-2.5 bg-white border border-slate-200 rounded-xl px-3.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowSportsVX}
                onChange={(e) => setAllowSportsVX(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-700"
              />
              <span className="text-xs font-semibold text-slate-800">
                Allow Sports (V–X)
              </span>
            </label>
            <label className="min-h-[44px] flex items-center gap-2.5 bg-white border border-slate-200 rounded-xl px-3.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowComputerVX}
                onChange={(e) => setAllowComputerVX(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-700"
              />
              <span className="text-xs font-semibold text-slate-800">
                Allow Computer (V–X)
              </span>
            </label>
            <label className="min-h-[44px] flex items-center gap-2.5 bg-white border border-slate-200 rounded-xl px-3.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowDrawingVX}
                onChange={(e) => setAllowDrawingVX(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-700"
              />
              <span className="text-xs font-semibold text-slate-800">
                Allow Drawing (V–X)
              </span>
            </label>
          </div>
        </div>

        {generatedBanner && (
          <div className="rounded-xl bg-green-50 border border-green-200 px-4 py-3 text-xs font-semibold text-green-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-green-700 shrink-0" />
            <span>{generatedBanner}</span>
          </div>
        )}

        {warnings.length > 0 && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Scheduler Fallbacks & Notes ({warnings.length})</span>
            </div>
            <ul className="list-disc pl-5 text-xs text-amber-800 space-y-1">
              {warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Live Class V–X Weekly Activity Checklist */}
      {activityChecklist.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="text-sm font-display font-bold text-slate-900">
            Class V–X Activity Weekly Checklist (Live Status)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {activityChecklist.map((item) => (
              <div
                key={`${item.cls}-${item.sec}`}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-bold text-slate-800">
                  {item.cls}-{item.sec}
                </span>
                <div className="flex items-center gap-2">
                  {allowSportsVX && (
                    <span
                      className={`px-2 py-0.5 rounded font-semibold ${
                        item.hasSports
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      Sports {item.hasSports ? '✓' : '—'}
                    </span>
                  )}
                  {allowComputerVX && (
                    <span
                      className={`px-2 py-0.5 rounded font-semibold ${
                        item.hasComputer
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      Comp {item.hasComputer ? '✓' : '—'}
                    </span>
                  )}
                  {allowDrawingVX && (
                    <span
                      className={`px-2 py-0.5 rounded font-semibold ${
                        item.hasDrawing
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      Art {item.hasDrawing ? '✓' : '—'}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Weekly Load Balance Across Teachers */}
      {routineSlots.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-display font-bold text-slate-900">
              Weekly Teacher Load Balance
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('edit-routine')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-semibold flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Open Edit Routine</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('manual-routine')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-800"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Tweak in Manual Routine</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {teacherLoads.map(({ teacher, weeklyCount }) => (
              <div
                key={teacher.id}
                className="rounded-xl border border-slate-200 px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div
                    className="text-xs font-bold truncate"
                    style={{ color: teacher.colorHex }}
                  >
                    {teacher.name}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {teacher.role} · {teacher.appointmentSubject}
                  </div>
                </div>
                <div className="text-sm font-mono font-bold text-slate-900 tabular-nums shrink-0">
                  {weeklyCount}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Routine Preview Grid */}
      {routineSlots.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-display font-bold text-slate-900">
                Generated Timetable Preview
              </h3>
              <p className="text-xs text-slate-500">
                Select any class & section or open Edit / Manual Routine to swap or lock periods
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={previewClass}
                onChange={(e) => setPreviewClass(e.target.value)}
                className="min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
              >
                {classLabels.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={previewSection}
                onChange={(e) => setPreviewSection(e.target.value)}
                className="min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
              >
                {sectionLabels.map((s) => (
                  <option key={s} value={s}>
                    Sec {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-xs">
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
                          <div>P{p}</div>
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
                        const cellSlots = routineSlots.filter(
                          (s) =>
                            s.day === day &&
                            s.periodNumber === p &&
                            s.classLabel === previewClass &&
                            s.section === previewSection
                        );
                        return (
                          <React.Fragment key={p}>
                            <td className="p-2 border border-slate-200 text-center">
                              {p > dayMax ? (
                                <span className="text-slate-300">—</span>
                              ) : cellSlots.length > 0 ? (
                                <div className="space-y-1">
                                  {cellSlots.map((slot) => {
                                    const t = teacherMap.get(slot.teacherId);
                                    return (
                                      <div key={slot.id}>
                                        <div className="font-bold text-slate-900 inline-flex items-center gap-1 justify-center">
                                          <span>{slot.subject}</span>
                                          {slot.isLocked && (
                                            <Lock className="w-3 h-3 text-amber-600" />
                                          )}
                                        </div>
                                        {t && (
                                          <div
                                            className="text-[11px] font-semibold mt-0.5"
                                            style={{ color: t.colorHex }}
                                          >
                                            {t.name}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <span className="text-slate-400">Free</span>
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
        </section>
      )}
      {routineSlots.length === 0 && teachers.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-2">
          <Sparkles className="w-7 h-7 text-indigo-600 mx-auto" />
          <div className="text-sm font-bold text-slate-900">
            Ready to generate your school&apos;s timetable
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Tap &ldquo;Generate Auto Routine&rdquo; above to automatically distribute subjects and teachers across all classes and sections.
          </p>
        </div>
      )}
    </div>
  );
};
