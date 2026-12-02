import React, { useMemo, useState } from 'react';
import {
  Download,
  Lock,
  MessageSquare,
  Printer,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import {
  DAYS_OF_WEEK,
  SHORT_DAY_LABELS,
  formatTime12Hour,
  generateClassLabels,
  generateSectionLabels,
  getTiffinTimeRange,
} from '../constants/schoolConstants';
import type {
  DailyAbsence,
  DailyOverrideState,
  DailyProxy,
  DayOfWeek,
  RoutineSlot,
  SchoolProfile,
  Teacher,
} from '../types/school';
import {
  type PdfExportMode,
  buildMasterRoutineWhatsappText,
  exportRoutinePdf,
  openWhatsappGroupShare,
} from '../utils/whatsappAndPdf';
import { BrandLogo } from './BrandLogo';

interface PrintAndSaveViewProps {
  profile: SchoolProfile;
  teachers: Teacher[];
  routineSlots: RoutineSlot[];
  absencesToday: DailyAbsence[];
  proxiesToday: DailyProxy[];
  dailyOverride: DailyOverrideState;
}

function getTodayDay(): DayOfWeek {
  const jsDay = new Date().getDay();
  if (jsDay === 0) return 'Monday';
  return DAYS_OF_WEEK[jsDay - 1] ?? 'Monday';
}

export const PrintAndSaveView: React.FC<PrintAndSaveViewProps> = ({
  profile,
  teachers,
  routineSlots,
  absencesToday,
  proxiesToday,
  dailyOverride,
}) => {
  const classLabels = useMemo(
    () => generateClassLabels(profile.totalClasses, profile.startClassNumber),
    [profile.totalClasses, profile.startClassNumber]
  );
  const sectionLabels = useMemo(
    () => generateSectionLabels(profile.sectionsPerClass),
    [profile.sectionsPerClass]
  );

  const [mode, setMode] = useState<PdfExportMode>('class');
  const [selectedClass, setSelectedClass] = useState(classLabels[0] ?? 'Class V');
  const [selectedSection, setSelectedSection] = useState(sectionLabels[0] ?? 'A');
  const [selectedTeacherId, setSelectedTeacherId] = useState(teachers[0]?.id ?? '');
  const [masterDay, setMasterDay] = useState<DayOfWeek>('Monday');
  const [savingPdf, setSavingPdf] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const maxPeriods = Math.max(...Object.values(profile.dayPeriods), 7);
  const tiffinRange = getTiffinTimeRange(profile);
  const timingMap = new Map(profile.periodTimings.map((pt) => [pt.periodNumber, pt]));
  const todayDay = getTodayDay();
  const todayDateLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const activeTeacher =
    teachers.find((t) => t.id === selectedTeacherId) ?? teachers[0] ?? null;

  const handleSavePdf = async () => {
    setSavingPdf(true);
    try {
      const result = await exportRoutinePdf({
        mode,
        profile,
        routineSlots,
        teachers,
        selectedClassLabel: selectedClass,
        selectedSection,
        selectedTeacherId: activeTeacher?.id,
        todayDayName: todayDay,
        todayDateLabel,
        absencesToday,
        proxiesToday,
        dailyOverride,
      });
      setFeedback({
        type: 'success',
        text:
          result === 'shared'
            ? 'PDF created and opened in Android Share / Save Sheet.'
            : 'PDF downloaded cleanly to your device.',
      });
    } catch (err) {
      console.error(err);
      setFeedback({
        type: 'error',
        text: 'Could not generate PDF. Try printing directly or check storage permissions.',
      });
    } finally {
      setSavingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSendRoutineWhatsapp = () => {
    if (!profile.whatsappGroupName.trim()) {
      setFeedback({
        type: 'error',
        text: "Configure your School Teachers' WhatsApp Group in School Profile Update first.",
      });
      return;
    }
    if (!profile.whatsappPrivacyApproved) {
      setFeedback({
        type: 'error',
        text: 'Admin privacy approval is required in School Profile Update before sending externally.',
      });
      return;
    }
    if (!navigator.onLine) {
      setFeedback({
        type: 'error',
        text: 'No internet connection. WhatsApp delivery requires an active internet connection.',
      });
      return;
    }
    const text = buildMasterRoutineWhatsappText({
      profile,
      routineSlots,
      teachers,
    });
    openWhatsappGroupShare(text);
  };

  const absentIds = new Set(absencesToday.map((a) => a.teacherId));
  const offSet = new Set(dailyOverride.offClasses);

  return (
    <div className="space-y-5">
      {/* Control Toolbar (Hidden on Print) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-display font-bold text-slate-900">
              Print & Save Routines (Android PDF Ready)
            </h2>
            <p className="text-xs text-slate-500">
              Export Class-wise, Teacher-wise, Class Master, Teacher Master, or Today&apos;s Daily Routine & Proxy Sheet
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={savingPdf}
              onClick={handleSavePdf}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              <span>{savingPdf ? 'Saving PDF...' : 'Save / Share PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleSendRoutineWhatsapp}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Send to Teachers&apos; Group</span>
            </button>
          </div>
        </div>

        {/* 5 Mode Segmented Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 bg-slate-100 rounded-xl">
          {(
            [
              { id: 'class', label: 'Class-Wise' },
              { id: 'teacher', label: 'Teacher-Wise' },
              { id: 'master-class', label: 'Class Master' },
              { id: 'master-teacher', label: 'Teacher Master' },
              { id: 'daily-sheet', label: 'Daily Proxy Sheet' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`min-h-[40px] px-2.5 rounded-lg text-xs font-bold transition-colors ${
                mode === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Sub-filters */}
        {mode === 'class' && (
          <div className="flex flex-wrap gap-2">
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            >
              {classLabels.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              className="min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            >
              {sectionLabels.map((s) => (
                <option key={s} value={s}>
                  Section {s}
                </option>
              ))}
            </select>
          </div>
        )}

        {mode === 'teacher' && (
          <div>
            <select
              value={activeTeacher?.id ?? ''}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="min-h-[42px] px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.role} · {t.appointmentSubject})
                </option>
              ))}
            </select>
          </div>
        )}

        {(mode === 'master-class' || mode === 'master-teacher') && (
          <div className="flex flex-wrap gap-1.5">
            {DAYS_OF_WEEK.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setMasterDay(d)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border ${
                  masterDay === d
                    ? 'bg-indigo-700 text-white border-indigo-700'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        )}

        {feedback && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-semibold border flex items-center gap-2 ${
              feedback.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-green-50 border-green-200 text-green-800'
            }`}
          >
            {feedback.type === 'error' &&
              (!navigator.onLine ? (
                <WifiOff className="w-4 h-4 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0" />
              ))}
            <span>{feedback.text}</span>
          </div>
        )}
      </section>

      {/* Printable / Branded Sheet Preview */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-4 border-b border-slate-200">
          <div>
            <h3 className="text-xl font-display font-extrabold text-slate-900">
              {profile.schoolName}
            </h3>
            <div className="text-xs text-slate-600 mt-0.5">
              {profile.headRole}: {profile.headName} ·{' '}
              {mode === 'class'
                ? `Class-Wise Routine: ${selectedClass} - Section ${selectedSection}`
                : mode === 'teacher'
                  ? `Teacher Routine: ${activeTeacher?.name ?? 'N/A'}`
                  : mode === 'master-class'
                    ? `Class-Wise Master Routine — ${masterDay}`
                    : mode === 'master-teacher'
                      ? `Teacher-Wise Master Routine — ${masterDay}`
                      : `Daily Routine & Proxy Sheet — ${todayDay} (${todayDateLabel})`}
            </div>
          </div>
          <BrandLogo size="sm" />
        </div>

        {mode === 'class' && (
          <table className="w-full min-w-[700px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="p-2.5 text-left font-bold border border-slate-300 w-24">
                  Day
                </th>
                {Array.from({ length: maxPeriods }, (_, i) => i + 1).map((p) => {
                  const timing = timingMap.get(p);
                  return (
                    <React.Fragment key={p}>
                      <th className="p-2 text-center font-bold border border-slate-300">
                        <div>P{p}</div>
                        {timing && (
                          <div className="text-[10px] font-normal tabular-nums">
                            {formatTime12Hour(timing.startTime)}
                          </div>
                        )}
                      </th>
                      {p === profile.tiffinAfterPeriod && tiffinRange && (
                        <th className="p-2 text-center font-bold border border-amber-300 bg-amber-50">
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
                    <td className="p-2.5 font-bold border border-slate-300 bg-slate-50">
                      {SHORT_DAY_LABELS[day]}
                    </td>
                    {Array.from({ length: maxPeriods }, (_, i) => i + 1).map((p) => {
                      const cellSlots = routineSlots.filter(
                        (s) =>
                          s.day === day &&
                          s.periodNumber === p &&
                          s.classLabel === selectedClass &&
                          s.section === selectedSection
                      );
                      return (
                        <React.Fragment key={p}>
                          <td className="p-2 border border-slate-300 text-center">
                            {p > dayMax ? (
                              '—'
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
                                          className="text-[11px] font-semibold"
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
                              'Free'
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
        )}

        {mode === 'teacher' && activeTeacher && (
          <table className="w-full min-w-[700px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="p-2.5 text-left font-bold border border-slate-300 w-24">
                  Day
                </th>
                {Array.from({ length: maxPeriods }, (_, i) => i + 1).map((p) => {
                  const timing = timingMap.get(p);
                  return (
                    <React.Fragment key={p}>
                      <th className="p-2 text-center font-bold border border-slate-300">
                        <div>P{p}</div>
                        {timing && (
                          <div className="text-[10px] font-normal tabular-nums">
                            {formatTime12Hour(timing.startTime)}
                          </div>
                        )}
                      </th>
                      {p === profile.tiffinAfterPeriod && tiffinRange && (
                        <th className="p-2 text-center font-bold border border-amber-300 bg-amber-50">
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
                    <td className="p-2.5 font-bold border border-slate-300 bg-slate-50">
                      {SHORT_DAY_LABELS[day]}
                    </td>
                    {Array.from({ length: maxPeriods }, (_, i) => i + 1).map((p) => {
                      const slot = routineSlots.find(
                        (s) =>
                          s.day === day &&
                          s.periodNumber === p &&
                          s.teacherId === activeTeacher.id
                      );
                      return (
                        <React.Fragment key={p}>
                          <td className="p-2 border border-slate-300 text-center">
                            {p > dayMax ? (
                              '—'
                            ) : slot ? (
                              <div>
                                <div className="font-bold text-slate-900">
                                  {slot.classLabel}-{slot.section}
                                </div>
                                <div className="text-[11px] text-slate-600">
                                  {slot.subject}
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400">Free</span>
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
        )}

        {mode === 'master-class' && (
          <table className="w-full min-w-[760px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="p-2.5 text-left font-bold border border-slate-300 w-28">
                  Class / Sec
                </th>
                {Array.from(
                  { length: profile.dayPeriods[masterDay] ?? 7 },
                  (_, i) => i + 1
                ).map((p) => {
                  const timing = timingMap.get(p);
                  return (
                    <React.Fragment key={p}>
                      <th className="p-2 text-center font-bold border border-slate-300">
                        <div>P{p}</div>
                        {timing && (
                          <div className="text-[10px] font-normal tabular-nums">
                            {formatTime12Hour(timing.startTime)}
                          </div>
                        )}
                      </th>
                      {p === profile.tiffinAfterPeriod && tiffinRange && (
                        <th className="p-2 text-center font-bold border border-amber-300 bg-amber-50">
                          Tiffin
                        </th>
                      )}
                    </React.Fragment>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {classLabels.flatMap((cls) =>
                sectionLabels.map((sec) => (
                  <tr key={`${cls}-${sec}`}>
                    <td className="p-2 font-bold border border-slate-300 bg-slate-50 whitespace-nowrap">
                      {cls} - {sec}
                    </td>
                    {Array.from(
                      { length: profile.dayPeriods[masterDay] ?? 7 },
                      (_, i) => i + 1
                    ).map((p) => {
                      const cellSlots = routineSlots.filter(
                        (s) =>
                          s.day === masterDay &&
                          s.periodNumber === p &&
                          s.classLabel === cls &&
                          s.section === sec
                      );
                      return (
                        <React.Fragment key={p}>
                          <td className="p-1.5 border border-slate-300 text-center">
                            {cellSlots.length > 0 ? (
                              <div className="space-y-1">
                                {cellSlots.map((slot) => {
                                  const t = teacherMap.get(slot.teacherId);
                                  return (
                                    <div key={slot.id}>
                                      <div className="font-bold text-slate-900">
                                        {slot.subject}
                                      </div>
                                      {t && (
                                        <div
                                          className="text-[11px] font-semibold"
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
                              '—'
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
                ))
              )}
            </tbody>
          </table>
        )}

        {(mode === 'master-teacher' || mode === 'daily-sheet') && (
          <table className="w-full min-w-[760px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="p-2.5 text-left font-bold border border-slate-300 w-36">
                  Teacher
                </th>
                {Array.from(
                  {
                    length:
                      profile.dayPeriods[mode === 'daily-sheet' ? todayDay : masterDay] ?? 7,
                  },
                  (_, i) => i + 1
                ).map((p) => {
                  const timing = timingMap.get(p);
                  return (
                    <React.Fragment key={p}>
                      <th className="p-2 text-center font-bold border border-slate-300">
                        <div>P{p}</div>
                        {timing && (
                          <div className="text-[10px] font-normal tabular-nums">
                            {formatTime12Hour(timing.startTime)}
                          </div>
                        )}
                      </th>
                      {p === profile.tiffinAfterPeriod && tiffinRange && (
                        <th className="p-2 text-center font-bold border border-amber-300 bg-amber-50">
                          Tiffin
                        </th>
                      )}
                    </React.Fragment>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {teachers.map((t) => {
                const targetDay = mode === 'daily-sheet' ? todayDay : masterDay;
                const isAbsent = mode === 'daily-sheet' && absentIds.has(t.id);
                return (
                  <tr key={t.id}>
                    <td className="p-2 font-bold border border-slate-300 bg-slate-50">
                      <div style={{ color: isAbsent ? '#DC2626' : t.colorHex }}>{t.name}</div>
                      <div className="text-[10px] font-normal text-slate-500">
                        {isAbsent ? 'ABSENT' : t.role}
                      </div>
                    </td>
                    {Array.from(
                      { length: profile.dayPeriods[targetDay] ?? 7 },
                      (_, i) => i + 1
                    ).map((p) => {
                      const reg = routineSlots.find(
                        (s) =>
                          s.day === targetDay &&
                          s.periodNumber === p &&
                          s.teacherId === t.id
                      );
                      const prx =
                        mode === 'daily-sheet'
                          ? proxiesToday.find(
                              (px) => px.periodNumber === p && px.substituteTeacherId === t.id
                            )
                          : undefined;
                      const isOff =
                        mode === 'daily-sheet' &&
                        reg &&
                        offSet.has(`${reg.classLabel}-${reg.section}`);
                      return (
                        <React.Fragment key={p}>
                          <td className="p-1.5 border border-slate-300 text-center">
                            {isAbsent ? (
                              <span className="text-red-600 font-semibold">Absent</span>
                            ) : prx ? (
                              <div className="font-bold text-green-800">
                                [PROXY] {prx.classLabel}-{prx.section}
                                <div className="text-[10px] font-normal">{prx.subject}</div>
                              </div>
                            ) : reg && !isOff ? (
                              <div>
                                <div className="font-bold text-slate-900">
                                  {reg.classLabel}-{reg.section}
                                </div>
                                <div className="text-[10px] text-slate-600">{reg.subject}</div>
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
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
};
