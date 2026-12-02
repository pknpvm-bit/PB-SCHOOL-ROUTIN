import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CalendarCog,
  CalendarOff,
  CheckCircle2,
  Copy,
  Download,
  MessageSquare,
  Printer,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  UserX,
  Users,
  WifiOff,
  X,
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
  DrawerPage,
  RoutineSlot,
  SchoolProfile,
  Teacher,
} from '../types/school';
import { rankSubstituteTeachers } from '../utils/substituteRanker';
import {
  buildDailyProxyWhatsappText,
  buildVariedTeacherProxyMessage,
  exportRoutinePdf,
  openWhatsappGroupShare,
} from '../utils/whatsappAndPdf';

interface DashboardViewProps {
  profile: SchoolProfile;
  teachers: Teacher[];
  routineSlots: RoutineSlot[];
  absencesToday: DailyAbsence[];
  proxiesToday: DailyProxy[];
  dailyOverride: DailyOverrideState;
  todayIso: string;
  onToggleAbsence: (teacherId: string) => Promise<void>;
  onAssignProxy: (proxy: DailyProxy) => Promise<void>;
  onSaveDailyOverride: (override: DailyOverrideState) => Promise<void>;
  onMarkWhatsappNotified: () => Promise<void>;
  onNavigate: (page: DrawerPage) => void;
}

function getTodaySchoolDay(date: Date): { dayName: DayOfWeek; isSunday: boolean } {
  const jsDay = date.getDay();
  if (jsDay === 0) {
    return { dayName: 'Monday', isSunday: true };
  }
  return { dayName: DAYS_OF_WEEK[jsDay - 1] ?? 'Monday', isSunday: false };
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  teachers,
  routineSlots,
  absencesToday,
  proxiesToday,
  dailyOverride,
  todayIso,
  onToggleAbsence,
  onAssignProxy,
  onSaveDailyOverride,
  onMarkWhatsappNotified,
  onNavigate,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [teacherListOpen, setTeacherListOpen] = useState(false);
  const [dayCardTeacherId, setDayCardTeacherId] = useState<string | null>(null);
  const [overridePanelOpen, setOverridePanelOpen] = useState(false);

  const [activeSlotForProxy, setActiveSlotForProxy] = useState<RoutineSlot | null>(null);
  const [selectedSubId, setSelectedSubId] = useState<string>('');
  const [whatsappFeedback, setWhatsappFeedback] = useState<{
    type: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);
  const [copiedPreview, setCopiedPreview] = useState(false);

  // Varied HT proxy message modal state
  const [htMessageModalProxy, setHtMessageModalProxy] = useState<DailyProxy | null>(null);
  const [htTemplateVariant, setHtTemplateVariant] = useState(0);
  const [copiedHtMsg, setCopiedHtMsg] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const { dayName, isSunday } = useMemo(() => getTodaySchoolDay(now), [now]);
  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const absentIds = useMemo(
    () => new Set(absencesToday.map((a) => a.teacherId)),
    [absencesToday]
  );

  const timingMap = useMemo(
    () => new Map(profile.periodTimings.map((pt) => [pt.periodNumber, pt])),
    [profile.periodTimings]
  );
  const tiffinRange = getTiffinTimeRange(profile);

  const classLabels = useMemo(
    () => generateClassLabels(profile.totalClasses, profile.startClassNumber),
    [profile.totalClasses, profile.startClassNumber]
  );
  const sectionLabels = useMemo(
    () => generateSectionLabels(profile.sectionsPerClass),
    [profile.sectionsPerClass]
  );
  const allClassSections = useMemo(
    () => classLabels.flatMap((c) => sectionLabels.map((s) => `${c}-${s}`)),
    [classLabels, sectionLabels]
  );

  const liveDateLabel = now.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const offClassSet = useMemo(
    () => new Set(dailyOverride.offClasses),
    [dailyOverride.offClasses]
  );
  const closesAfterTiffin =
    dailyOverride.closesAfterTiffin && profile.tiffinAfterPeriod > 0;

  const isSlotActiveToday = (s: {
    classLabel: string;
    section: string;
    periodNumber: number;
  }) => {
    if (offClassSet.has(`${s.classLabel}-${s.section}`)) return false;
    if (closesAfterTiffin && s.periodNumber > profile.tiffinAfterPeriod) return false;
    return true;
  };

  // Collect all active scheduled periods today for ALL teachers marked absent
  const absentScheduledSlots = useMemo(() => {
    if (absentIds.size === 0) return [];
    return routineSlots
      .filter(
        (s) =>
          s.day === dayName &&
          absentIds.has(s.teacherId) &&
          !offClassSet.has(`${s.classLabel}-${s.section}`) &&
          (!closesAfterTiffin || s.periodNumber <= profile.tiffinAfterPeriod)
      )
      .sort((a, b) => {
        if (a.periodNumber !== b.periodNumber) return a.periodNumber - b.periodNumber;
        return `${a.classLabel}-${a.section}`.localeCompare(`${b.classLabel}-${b.section}`);
      });
  }, [
    absentIds,
    routineSlots,
    dayName,
    offClassSet,
    closesAfterTiffin,
    profile.tiffinAfterPeriod,
  ]);

  const proxyBySlotKey = useMemo(() => {
    const map = new Map<string, DailyProxy>();
    for (const p of proxiesToday) {
      map.set(`${p.periodNumber}|${p.classLabel}|${p.section}`, p);
    }
    return map;
  }, [proxiesToday]);

  const candidatesForActiveSlot = useMemo(() => {
    if (!activeSlotForProxy) return [];
    return rankSubstituteTeachers({
      day: dayName,
      periodNumber: activeSlotForProxy.periodNumber,
      classLabel: activeSlotForProxy.classLabel,
      section: activeSlotForProxy.section,
      subject: activeSlotForProxy.subject,
      teachers,
      routineSlots,
      absencesToday,
      proxiesToday,
      profile,
      dailyOverride,
    });
  }, [
    activeSlotForProxy,
    dayName,
    teachers,
    routineSlots,
    absencesToday,
    proxiesToday,
    profile,
    dailyOverride,
  ]);

  const assignedProxyCount = absentScheduledSlots.filter((s) =>
    proxyBySlotKey.has(`${s.periodNumber}|${s.classLabel}|${s.section}`)
  ).length;
  const unassignedProxyCount = absentScheduledSlots.length - assignedProxyCount;

  const openProxySheet = (slot: RoutineSlot) => {
    const existing = proxyBySlotKey.get(
      `${slot.periodNumber}|${slot.classLabel}|${slot.section}`
    );
    const ranked = rankSubstituteTeachers({
      day: dayName,
      periodNumber: slot.periodNumber,
      classLabel: slot.classLabel,
      section: slot.section,
      subject: slot.subject,
      teachers,
      routineSlots,
      absencesToday,
      proxiesToday,
      profile,
      dailyOverride,
    });
    setSelectedSubId(existing?.substituteTeacherId ?? ranked[0]?.teacher.id ?? '');
    setActiveSlotForProxy(slot);
  };

  const handleConfirmSubstitute = async () => {
    if (!activeSlotForProxy || !selectedSubId) return;
    const newProxy: DailyProxy = {
      id: `proxy_${todayIso}_${activeSlotForProxy.periodNumber}_${activeSlotForProxy.classLabel}_${activeSlotForProxy.section}`,
      dateIso: todayIso,
      dayName,
      periodNumber: activeSlotForProxy.periodNumber,
      classLabel: activeSlotForProxy.classLabel,
      section: activeSlotForProxy.section,
      absentTeacherId: activeSlotForProxy.teacherId,
      subject: activeSlotForProxy.subject,
      substituteTeacherId: selectedSubId,
      assignedAt: new Date().toISOString(),
      whatsappNotified: false,
    };
    await onAssignProxy(newProxy);
    setActiveSlotForProxy(null);

    // Rotate varied HT message tone for each proxy confirmation
    setHtTemplateVariant((v) => (v + 1) % 6);
    setHtMessageModalProxy(newProxy);

    if (profile.whatsappAutoSendEnabled && profile.whatsappPrivacyApproved) {
      if (!navigator.onLine) {
        setWhatsappFeedback({
          type: 'error',
          text: "Substitute saved offline in SQLite. Internet is required to send to Teachers' WhatsApp Group.",
        });
      } else {
        setWhatsappFeedback({
          type: 'success',
          text: 'Substitute assigned in GREEN for today only (base routine unchanged).',
        });
      }
    }
  };

  const toggleOffClass = async (clsSec: string) => {
    const exists = dailyOverride.offClasses.includes(clsSec);
    const nextOff = exists
      ? dailyOverride.offClasses.filter((c) => c !== clsSec)
      : [...dailyOverride.offClasses, clsSec];
    await onSaveDailyOverride({
      ...dailyOverride,
      dateIso: todayIso,
      offClasses: nextOff,
    });
  };

  const toggleClosesAfterTiffin = async () => {
    await onSaveDailyOverride({
      ...dailyOverride,
      dateIso: todayIso,
      closesAfterTiffin: !dailyOverride.closesAfterTiffin,
    });
  };

  const handleSendToWhatsappGroup = async () => {
    if (!profile.whatsappGroupName.trim()) {
      setWhatsappFeedback({
        type: 'error',
        text: "Please configure your School Teachers' WhatsApp Group in School Profile Update first.",
      });
      return;
    }
    if (!profile.whatsappPrivacyApproved) {
      setWhatsappFeedback({
        type: 'error',
        text: 'Admin privacy approval is required in School Profile Update before sharing externally with WhatsApp.',
      });
      return;
    }
    if (!isOnline) {
      setWhatsappFeedback({
        type: 'error',
        text: 'No internet connection detected. WhatsApp delivery requires internet; proxy assignments stay saved offline.',
      });
      return;
    }
    const text = buildDailyProxyWhatsappText({
      profile,
      dateLabel: liveDateLabel,
      dayName,
      absences: absencesToday,
      proxies: proxiesToday,
      routineSlots,
      teachers,
      dailyOverride,
    });
    await onMarkWhatsappNotified();
    setWhatsappFeedback({
      type: 'success',
      text: `Opening WhatsApp to share today's proxy chart with "${profile.whatsappGroupName}".`,
    });
    openWhatsappGroupShare(text);
  };

  const handleCopyWhatsappSummary = async () => {
    const text = buildDailyProxyWhatsappText({
      profile,
      dateLabel: liveDateLabel,
      dayName,
      absences: absencesToday,
      proxies: proxiesToday,
      routineSlots,
      teachers,
      dailyOverride,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPreview(true);
      setTimeout(() => setCopiedPreview(false), 2000);
    } catch {
      setWhatsappFeedback({
        type: 'info',
        text: "Clipboard unavailable; use the Send to Teachers' Group button.",
      });
    }
  };

  // Today's All-Teacher Workload calculation (considering absent, offClasses, closesAfterTiffin, and proxies)
  const dayMaxPeriods = profile.dayPeriods[dayName] ?? 7;
  const effectiveMaxPeriods = closesAfterTiffin
    ? Math.min(dayMaxPeriods, profile.tiffinAfterPeriod)
    : dayMaxPeriods;

  const todayTeacherWorkloads = useMemo(() => {
    return teachers.map((t) => {
      const isAbsent = absentIds.has(t.id);
      if (isAbsent) {
        return { teacher: t, isAbsent: true, regularActive: 0, proxyActive: 0, total: 0 };
      }
      const regularActive = routineSlots.filter(
        (s) => s.day === dayName && s.teacherId === t.id && isSlotActiveToday(s)
      ).length;
      const proxyActive = proxiesToday.filter(
        (p) => p.substituteTeacherId === t.id && isSlotActiveToday(p)
      ).length;
      return {
        teacher: t,
        isAbsent: false,
        regularActive,
        proxyActive,
        total: regularActive + proxyActive,
      };
    });
  }, [teachers, absentIds, routineSlots, proxiesToday, dayName, offClassSet, closesAfterTiffin]);

  const activeHtMessageText = useMemo(() => {
    if (!htMessageModalProxy) return '';
    const subT = teacherMap.get(htMessageModalProxy.substituteTeacherId);
    if (!subT) return '';
    return buildVariedTeacherProxyMessage({
      profile,
      teacher: subT,
      proxy: htMessageModalProxy,
      dayName,
      dateLabel: liveDateLabel,
      routineSlots,
      proxiesToday,
      dailyOverride,
      variantIndex: htTemplateVariant,
    });
  }, [
    htMessageModalProxy,
    teacherMap,
    profile,
    dayName,
    liveDateLabel,
    routineSlots,
    proxiesToday,
    dailyOverride,
    htTemplateVariant,
  ]);

  const handleExportDailySheetPdf = async () => {
    const mode = await exportRoutinePdf({
      mode: 'daily-sheet',
      profile,
      routineSlots,
      teachers,
      todayDayName: dayName,
      todayDateLabel: liveDateLabel,
      absencesToday,
      proxiesToday,
      dailyOverride,
    });
    setWhatsappFeedback({
      type: 'success',
      text:
        mode === 'shared'
          ? "Today's Daily Routine & Proxy Sheet shared via Android PDF Share sheet."
          : "Today's Daily Routine & Proxy Sheet PDF downloaded.",
    });
  };

  return (
    <div className="space-y-6">
      {/* Compact Command Bar: Teacher List Button + Daily Overrides + Live Stats */}
      <section className="bg-white/95 rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div>
          <div className="text-xs font-bold text-indigo-700">
            {isSunday ? 'Sunday · Previewing Monday Schedule' : `${dayName} Active Schedule`}
            {closesAfterTiffin ? ` · Closes After Tiffin (P${profile.tiffinAfterPeriod})` : ''}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
            <span className="font-semibold text-slate-900">{teachers.length} Teachers</span>
            <span aria-hidden="true">·</span>
            <span className={absencesToday.length > 0 ? 'text-red-700 font-bold' : ''}>
              {absencesToday.length} Absent Today
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {assignedProxyCount}/{absentScheduledSlots.length} Proxies Covered
            </span>
            {dailyOverride.offClasses.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 font-semibold">
                  {dailyOverride.offClasses.length} Off-Class Marked
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setTeacherListOpen(true)}
            className="min-h-[46px] px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-bold flex items-center gap-2 shadow-sm"
          >
            <Users className="w-4 h-4" />
            <span>Teacher List ({teachers.length})</span>
            {absencesToday.length > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-red-600 text-white text-xs font-extrabold tabular-nums">
                {absencesToday.length} Absent
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setOverridePanelOpen((v) => !v)}
            className={`min-h-[46px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
              dailyOverride.closesAfterTiffin || dailyOverride.offClasses.length > 0
                ? 'bg-amber-50 border-amber-400 text-amber-900'
                : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <CalendarOff className="w-4 h-4" />
            <span>Today&apos;s Off-Class / Tiffin Close</span>
          </button>
        </div>
      </section>

      {/* Collapsible Today's Holiday / Off-Class & Closes-After-Tiffin Panel */}
      {overridePanelOpen && (
        <section className="bg-white/95 rounded-2xl border border-amber-200 p-4 sm:p-5 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-display font-bold text-slate-900">
                Today&apos;s Special Schedule Adjustments ({todayIso})
              </h3>
              <p className="text-xs text-slate-500">
                Updates real remaining teacher workload before smart proxy ranking (does not alter your master routine)
              </p>
            </div>
            <label className="min-h-[42px] px-3.5 py-1.5 rounded-xl bg-amber-50 border border-amber-300 flex items-center gap-2.5 cursor-pointer text-xs font-bold text-amber-950">
              <input
                type="checkbox"
                checked={dailyOverride.closesAfterTiffin}
                onChange={toggleClosesAfterTiffin}
                className="w-4 h-4 rounded text-amber-700"
              />
              <span>
                School Closes After Tiffin Today (Up to P{profile.tiffinAfterPeriod})
              </span>
            </label>
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-700 mb-2">
              Mark Any Class / Section Holiday or Off Today:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {allClassSections.map((cs) => {
                const isOff = offClassSet.has(cs);
                return (
                  <button
                    key={cs}
                    type="button"
                    onClick={() => toggleOffClass(cs)}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                      isOff
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {cs} {isOff ? '(Off)' : ''}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Absent Teachers' Scheduled Periods (RED unassigned / GREEN assigned) */}
      <section className="bg-white/95 rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900">
              Absent Teachers&apos; Scheduled Periods ({dayName})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Red boxes need a substitute · Tap any box to assign · Assigned boxes turn Green (today only)
            </p>
          </div>
          {absentScheduledSlots.length > 0 && (
            <div className="text-xs font-semibold tabular-nums">
              <span className="text-red-600">{unassignedProxyCount} Unassigned</span>
              <span className="text-slate-400 mx-1.5">·</span>
              <span className="text-green-600">{assignedProxyCount} Assigned</span>
            </div>
          )}
        </div>

        {teachers.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center space-y-3">
            <Users className="w-8 h-8 text-indigo-600 mx-auto" />
            <div className="text-sm font-bold text-slate-800">No teachers added yet</div>
            <button
              type="button"
              onClick={() => onNavigate('teachers')}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-indigo-700 text-white text-xs font-bold"
            >
              Add Teachers Now
            </button>
          </div>
        ) : absencesToday.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-6 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-green-600 mx-auto" />
            <div className="text-sm font-semibold text-slate-800">
              All teachers marked present for {dayName}
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Tap <strong>Teacher List</strong> above to mark any absent teacher and arrange smart substitute proxies.
            </p>
          </div>
        ) : routineSlots.length === 0 ? (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 space-y-3">
            <div className="flex items-start gap-2.5 text-amber-900">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold">No routine created yet</div>
                <p className="text-xs mt-1">
                  Teachers are marked absent, but no class routine exists in local SQLite yet. Generate a routine first.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('auto-routine')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold flex items-center gap-2"
            >
              <CalendarCog className="w-4 h-4" />
              <span>Open Auto Routine Maker</span>
            </button>
          </div>
        ) : absentScheduledSlots.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 text-sm text-slate-600">
            Selected absent teacher(s) have no active regular classes scheduled right now on {dayName}.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {absentScheduledSlots.map((slot) => {
              const absentT = teacherMap.get(slot.teacherId);
              const proxy = proxyBySlotKey.get(
                `${slot.periodNumber}|${slot.classLabel}|${slot.section}`
              );
              const subT = proxy ? teacherMap.get(proxy.substituteTeacherId) : undefined;
              const timing = timingMap.get(slot.periodNumber);
              const isAssigned = Boolean(proxy && subT);

              return (
                <div
                  key={slot.id}
                  className={`rounded-2xl p-4 border-2 transition-all flex flex-col justify-between ${
                    isAssigned
                      ? 'bg-green-50 border-green-600 text-green-950'
                      : 'bg-red-50 border-red-600 text-red-950'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openProxySheet(slot)}
                    className="text-left w-full"
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wide tabular-nums opacity-85">
                          Period {slot.periodNumber}
                          {timing ? ` · ${formatTime12Hour(timing.startTime)}` : ''}
                        </div>
                        <div className="text-base font-display font-extrabold mt-0.5">
                          {slot.classLabel} - {slot.section}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                          isAssigned ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
                        }`}
                      >
                        {isAssigned ? 'Assigned' : 'Unassigned'}
                      </span>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-black/10 space-y-1 w-full">
                      <div className="text-xs font-semibold">
                        Subject: {slot.subject}{' '}
                        <span className="font-normal opacity-80">
                          (Absent: {absentT?.name ?? 'Teacher'})
                        </span>
                      </div>
                      {isAssigned && subT ? (
                        <div className="text-xs font-bold text-green-800 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-green-700 shrink-0" />
                          <span>
                            Substitute: {subT.name} ({subT.role})
                          </span>
                        </div>
                      ) : (
                        <div className="text-xs font-bold text-red-700">
                          Tap to select substitute teacher →
                        </div>
                      )}
                    </div>
                  </button>

                  {isAssigned && proxy && (
                    <button
                      type="button"
                      onClick={() => {
                        setHtTemplateVariant((v) => (v + 1) % 6);
                        setHtMessageModalProxy(proxy);
                      }}
                      className="mt-2.5 w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-green-300 text-green-800 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-green-100"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>HT WhatsApp Note</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Single Teachers' WhatsApp Group Dispatch Card */}
        {absentScheduledSlots.length > 0 && (
          <div className="pt-3 border-t border-slate-100 space-y-3">
            {whatsappFeedback && (
              <div
                className={`rounded-xl px-4 py-3 text-xs font-medium border ${
                  whatsappFeedback.type === 'error'
                    ? 'bg-red-50 border-red-200 text-red-800'
                    : whatsappFeedback.type === 'success'
                      ? 'bg-green-50 border-green-200 text-green-800'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                {whatsappFeedback.text}
              </div>
            )}

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="text-xs text-slate-600 space-y-0.5">
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-green-700" />
                  <span>
                    Group Target: {profile.whatsappGroupName || 'Not configured yet'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {!isOnline ? (
                    <span className="text-red-600 font-semibold flex items-center gap-1">
                      <WifiOff className="w-3.5 h-3.5" /> Offline — Internet needed for WhatsApp
                    </span>
                  ) : !profile.whatsappPrivacyApproved ? (
                    <span className="text-amber-700 font-semibold flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5" /> Admin privacy approval needed in School Profile
                    </span>
                  ) : (
                    <span className="text-slate-500">
                      Sends proxy slots & updated chart ONLY to Teachers&apos; WhatsApp Group
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyWhatsappSummary}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50"
                >
                  <Copy className="w-4 h-4" />
                  <span>{copiedPreview ? 'Copied!' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSendToWhatsappGroup}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Send to Teachers&apos; Group</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Today's All-Teacher Workload Summary */}
      {teachers.length > 0 && (
        <section className="bg-white/95 rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-display font-bold text-slate-900">
                Today&apos;s All-Teacher Workload ({dayName})
              </h2>
              <p className="text-xs text-slate-500">
                Reflects active classes + today&apos;s assigned proxies minus off-classes/early Tiffin closure
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {todayTeacherWorkloads.map(
              ({ teacher, isAbsent, regularActive, proxyActive, total }) => (
                <div
                  key={teacher.id}
                  className={`rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 ${
                    isAbsent
                      ? 'bg-red-50/70 border-red-200'
                      : 'bg-slate-50/70 border-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className="text-xs font-bold truncate"
                      style={{ color: isAbsent ? '#DC2626' : teacher.colorHex }}
                    >
                      {teacher.name}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {isAbsent
                        ? 'Absent Today'
                        : `${regularActive} reg${proxyActive > 0 ? ` + ${proxyActive} proxy` : ''}`}
                    </div>
                  </div>
                  <div
                    className={`text-sm font-mono font-bold tabular-nums shrink-0 ${
                      isAbsent ? 'text-red-600' : 'text-slate-900'
                    }`}
                  >
                    {isAbsent ? '0' : total}
                  </div>
                </div>
              )
            )}
          </div>
        </section>
      )}

      {/* Today's All-Teacher Routine Sheet (Printable / Save PDF) */}
      {teachers.length > 0 && routineSlots.length > 0 && (
        <section className="bg-white/95 rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-display font-bold text-slate-900">
                Today&apos;s All-Teacher Routine ({dayName}, {todayIso})
              </h2>
              <p className="text-xs text-slate-500">
                Live view combining regular classes & today&apos;s Green proxy assignments
              </p>
            </div>

            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={handleExportDailySheetPdf}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Save Daily PDF</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                <span>Print</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="p-2.5 text-left font-bold border border-slate-200 w-40">
                    Teacher
                  </th>
                  {Array.from({ length: effectiveMaxPeriods }, (_, i) => i + 1).map((p) => {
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
                        {p === profile.tiffinAfterPeriod &&
                          tiffinRange &&
                          p < effectiveMaxPeriods && (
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
                {teachers.map((teacher) => {
                  const isAbsent = absentIds.has(teacher.id);
                  return (
                    <tr key={teacher.id} className={isAbsent ? 'bg-red-50/40' : ''}>
                      <td className="p-2 border border-slate-200 bg-slate-50/70">
                        <div
                          className="font-bold truncate"
                          style={{ color: isAbsent ? '#DC2626' : teacher.colorHex }}
                        >
                          {teacher.name}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {isAbsent ? 'ABSENT' : teacher.role}
                        </div>
                      </td>

                      {Array.from({ length: effectiveMaxPeriods }, (_, i) => i + 1).map(
                        (p) => {
                          const reg = routineSlots.find(
                            (s) =>
                              s.day === dayName &&
                              s.periodNumber === p &&
                              s.teacherId === teacher.id
                          );
                          const proxyIn = proxiesToday.find(
                            (px) =>
                              px.periodNumber === p && px.substituteTeacherId === teacher.id
                          );
                          const regIsOff =
                            reg && offClassSet.has(`${reg.classLabel}-${reg.section}`);
                          const proxyIsOff =
                            proxyIn &&
                            offClassSet.has(`${proxyIn.classLabel}-${proxyIn.section}`);

                          return (
                            <React.Fragment key={p}>
                              <td className="p-1.5 border border-slate-200 text-center">
                                {isAbsent ? (
                                  reg && !regIsOff ? (
                                    (() => {
                                      const prx = proxyBySlotKey.get(
                                        `${p}|${reg.classLabel}|${reg.section}`
                                      );
                                      const subT = prx
                                        ? teacherMap.get(prx.substituteTeacherId)
                                        : undefined;
                                      return (
                                        <div
                                          className={`rounded-lg px-1.5 py-1 font-semibold ${
                                            subT
                                              ? 'bg-green-100 text-green-900'
                                              : 'bg-red-100 text-red-800'
                                          }`}
                                        >
                                          <div>
                                            {reg.classLabel}-{reg.section}
                                          </div>
                                          <div className="text-[10px]">
                                            {subT ? `→ ${subT.name}` : 'Needs Proxy'}
                                          </div>
                                        </div>
                                      );
                                    })()
                                  ) : (
                                    <span className="text-red-400 text-[11px]">Absent</span>
                                  )
                                ) : proxyIn && !proxyIsOff ? (
                                  <div className="rounded-lg bg-green-100 border border-green-400 px-1.5 py-1 text-green-950 font-bold">
                                    <div>
                                      [PROXY] {proxyIn.classLabel}-{proxyIn.section}
                                    </div>
                                    <div className="text-[10px] font-semibold">
                                      {proxyIn.subject}
                                    </div>
                                  </div>
                                ) : reg && !regIsOff ? (
                                  <div>
                                    <div className="font-bold text-slate-900">
                                      {reg.classLabel}-{reg.section}
                                    </div>
                                    <div className="text-[11px] text-slate-600">
                                      {reg.subject}
                                    </div>
                                  </div>
                                ) : reg && regIsOff ? (
                                  <span className="text-amber-700 text-[11px] font-semibold">
                                    Class Off
                                  </span>
                                ) : (
                                  <span className="text-slate-400">Free</span>
                                )}
                              </td>
                              {p === profile.tiffinAfterPeriod &&
                                tiffinRange &&
                                p < effectiveMaxPeriods && (
                                  <td className="p-1.5 border border-amber-200 bg-amber-50/50 text-center text-[10px]">
                                    Break
                                  </td>
                                )}
                            </React.Fragment>
                          );
                        }
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Teacher List Modal (Opened via "Teacher List" Button) */}
      {teacherListOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Teacher List and Daily Attendance"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setTeacherListOpen(false)}
          />
          <div className="relative z-10 w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-display font-bold text-slate-900">
                  Teacher List & Daily Attendance ({teachers.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Tap Absent beside any teacher, or tap a teacher&apos;s name to preview their Day-Card
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTeacherListOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
              {teachers.map((teacher) => {
                const isAbsent = absentIds.has(teacher.id);
                const todayClasses = routineSlots.filter(
                  (s) => s.day === dayName && s.teacherId === teacher.id && isSlotActiveToday(s)
                ).length;
                const isDayCardExpanded = dayCardTeacherId === teacher.id;

                return (
                  <div key={teacher.id} className={isAbsent ? 'bg-red-50/50' : ''}>
                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setDayCardTeacherId(isDayCardExpanded ? null : teacher.id)
                        }
                        className="flex items-center gap-3 min-w-0 text-left flex-1"
                      >
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-display font-bold text-sm shrink-0"
                          style={{ backgroundColor: teacher.colorHex }}
                        >
                          {teacher.name
                            .split(' ')
                            .map((p) => p[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div
                            className="text-sm font-bold truncate"
                            style={{ color: isAbsent ? '#DC2626' : teacher.colorHex }}
                          >
                            {teacher.name}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {teacher.role} · {teacher.appointmentSubject} ·{' '}
                            <span className="tabular-nums font-semibold">
                              {todayClasses} today
                            </span>{' '}
                            · Tap for Day-Card
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleAbsence(teacher.id)}
                        className={`min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 ${
                          isAbsent
                            ? 'bg-red-600 text-white hover:bg-red-700'
                            : 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                        }`}
                      >
                        {isAbsent ? (
                          <>
                            <UserCheck className="w-4 h-4" />
                            <span>Absent (Undo)</span>
                          </>
                        ) : (
                          <>
                            <UserX className="w-4 h-4" />
                            <span>Absent</span>
                          </>
                        )}
                      </button>
                    </div>

                    {isDayCardExpanded && (
                      <div className="px-4 pb-3 pt-1 bg-slate-50 border-t border-slate-100">
                        <div className="text-[11px] font-bold text-slate-600 mb-1.5">
                          {teacher.name}&apos;s {dayName} Periods:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {Array.from({ length: effectiveMaxPeriods }, (_, i) => i + 1).map(
                            (p) => {
                              const s = routineSlots.find(
                                (sl) =>
                                  sl.day === dayName &&
                                  sl.periodNumber === p &&
                                  sl.teacherId === teacher.id
                              );
                              return (
                                <span
                                  key={p}
                                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold border ${
                                    s
                                      ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
                                      : 'bg-white border-slate-200 text-slate-400'
                                  }`}
                                >
                                  P{p}: {s ? `${s.classLabel}-${s.section} ${s.subject}` : 'Free'}
                                </span>
                              );
                            }
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-between items-center">
              <button
                type="button"
                onClick={() => {
                  setTeacherListOpen(false);
                  onNavigate('teachers');
                }}
                className="text-xs font-bold text-indigo-700 hover:underline"
              >
                Manage Full Staff Directory →
              </button>
              <button
                type="button"
                onClick={() => setTeacherListOpen(false)}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Substitute Teacher Picker Modal */}
      {activeSlotForProxy && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Assign Substitute Teacher"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setActiveSlotForProxy(null)}
          />
          <div className="relative z-10 w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />

            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-red-600">
                  Period {activeSlotForProxy.periodNumber} · {activeSlotForProxy.classLabel} -{' '}
                  {activeSlotForProxy.section}
                </div>
                <h3 className="text-lg font-display font-bold text-slate-900 mt-0.5">
                  Select Substitute for {activeSlotForProxy.subject}
                </h3>
                <p className="text-xs text-slate-500">
                  Ranked by lowest remaining workload today, no 3 consecutive periods, off-classes freed, & subject match (HT & TIC included).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSlotForProxy(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
              {candidatesForActiveSlot.length === 0 ? (
                <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
                  No free teachers found for Period {activeSlotForProxy.periodNumber}. Everyone is either scheduled in another class or marked absent today.
                </div>
              ) : (
                candidatesForActiveSlot.map((cand, idx) => {
                  const isSelected = selectedSubId === cand.teacher.id;
                  const isTopPick = idx === 0 && !cand.wouldCauseThreeConsecutive;
                  return (
                    <button
                      key={cand.teacher.id}
                      type="button"
                      onClick={() => setSelectedSubId(cand.teacher.id)}
                      className={`w-full text-left rounded-2xl p-3.5 border-2 transition-all flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'border-indigo-700 bg-indigo-50/70'
                          : cand.wouldCauseThreeConsecutive
                            ? 'border-amber-300 bg-amber-50/40'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0"
                          style={{ backgroundColor: cand.teacher.colorHex }}
                        >
                          {cand.teacher.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="text-sm font-bold"
                              style={{ color: cand.teacher.colorHex }}
                            >
                              {cand.teacher.name}
                            </span>
                            {isTopPick && (
                              <span className="text-[11px] font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-md">
                                Top Suitable
                              </span>
                            )}
                            {cand.wouldCauseThreeConsecutive && (
                              <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" /> 3rd Consecutive
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">
                            {cand.teacher.role} · {cand.reasonSummary}
                          </div>
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'border-indigo-700 bg-indigo-700'
                            : 'border-slate-300'
                        }`}
                      >
                        {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 pb-safe flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setActiveSlotForProxy(null)}
                className="min-h-[46px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedSubId}
                onClick={handleConfirmSubstitute}
                className="min-h-[46px] px-5 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-bold disabled:opacity-50"
              >
                Confirm Substitute
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Varied HT/TIC WhatsApp Proxy Message Generator Modal */}
      {htMessageModalProxy && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="HT Proxy WhatsApp Message"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setHtMessageModalProxy(null)}
          />
          <div className="relative z-10 w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-green-700">
                  Proxy Assigned in GREEN (Today Only)
                </div>
                <h3 className="text-base font-display font-bold text-slate-900">
                  {profile.headRole} Varied WhatsApp Message Preview
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setHtMessageModalProxy(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500">
                  Rotating respectful tone #{htTemplateVariant + 1} of 6 (with bold proxy slot)
                </span>
                <button
                  type="button"
                  onClick={() => setHtTemplateVariant((v) => (v + 1) % 6)}
                  className="min-h-[36px] px-3 py-1 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Change Tone</span>
                </button>
              </div>

              <textarea
                readOnly
                rows={9}
                value={activeHtMessageText}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs font-sans text-slate-800 leading-relaxed"
              />
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(activeHtMessageText);
                    setCopiedHtMsg(true);
                    setTimeout(() => setCopiedHtMsg(false), 2000);
                  } catch {
                    // ignore
                  }
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold flex items-center gap-1.5"
              >
                <Copy className="w-4 h-4" />
                <span>{copiedHtMsg ? 'Copied!' : 'Copy Message'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!profile.whatsappPrivacyApproved) {
                    setWhatsappFeedback({
                      type: 'error',
                      text: 'Approve Admin privacy consent in School Profile Update before sharing to WhatsApp.',
                    });
                    setHtMessageModalProxy(null);
                    return;
                  }
                  if (!navigator.onLine) {
                    setWhatsappFeedback({
                      type: 'error',
                      text: 'Internet connection required to open WhatsApp.',
                    });
                    setHtMessageModalProxy(null);
                    return;
                  }
                  openWhatsappGroupShare(activeHtMessageText);
                  setHtMessageModalProxy(null);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Share to Teachers&apos; Group</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
