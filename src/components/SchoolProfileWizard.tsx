import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Clock,
  Download,
  Info,
  Mail,
  MessageSquare,
  Save,
  ShieldCheck,
  Upload,
  Wifi,
} from 'lucide-react';
import {
  DAYS_OF_WEEK,
  SCHOOL_TYPES,
  SHORT_DAY_LABELS,
  buildDefaultPeriodTimings,
  createDefaultSchoolProfile,
  formatTime12Hour,
  generateClassLabels,
  getTiffinTimeRange,
} from '../constants/schoolConstants';
import { exportFullBackupJson, importFullBackupJson } from '../db/sqliteEngine';
import type {
  DayOfWeek,
  HeadRole,
  PeriodSlotTiming,
  SchoolProfile,
  SchoolType,
} from '../types/school';
import {
  saveOrShareBackupJson,
  scheduleMorningReminderNotification,
} from '../utils/whatsappAndPdf';
import { BrandLogo } from './BrandLogo';
import { PageAlponaBackground, PageAlponaDivider } from './AlponaArtwork';

interface SchoolProfileWizardProps {
  initialProfile: SchoolProfile | null;
  isFirstSetup: boolean;
  onSave: (profile: SchoolProfile) => Promise<void>;
  onCancel?: () => void;
  onBackupRestored?: () => Promise<void>;
}

function clampInt(raw: string, min: number, max: number, fallback: number): number {
  const parsed = Number.parseInt(raw.trim(), 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

export const SchoolProfileWizard: React.FC<SchoolProfileWizardProps> = ({
  initialProfile,
  isFirstSetup,
  onSave,
  onCancel,
  onBackupRestored,
}) => {
  const defaults = useMemo(
    () => initialProfile ?? createDefaultSchoolProfile(),
    [initialProfile]
  );

  const [schoolName, setSchoolName] = useState(defaults.schoolName);
  const [schoolType, setSchoolType] = useState<SchoolType>(defaults.schoolType ?? 'Higher');
  const [headRole, setHeadRole] = useState<HeadRole>(defaults.headRole);
  const [headName, setHeadName] = useState(defaults.headName);
  const [startClassNumber, setStartClassNumber] = useState(defaults.startClassNumber);

  // String states for all numeric inputs so user can clear to "" before typing new numbers
  const [totalClassesStr, setTotalClassesStr] = useState(String(defaults.totalClasses));
  const [sectionsPerClassStr, setSectionsPerClassStr] = useState(
    String(defaults.sectionsPerClass)
  );
  const [totalTeachersStr, setTotalTeachersStr] = useState(String(defaults.totalTeachers));
  const [dayPeriodsStr, setDayPeriodsStr] = useState<Record<DayOfWeek, string>>({
    Monday: String(defaults.dayPeriods.Monday),
    Tuesday: String(defaults.dayPeriods.Tuesday),
    Wednesday: String(defaults.dayPeriods.Wednesday),
    Thursday: String(defaults.dayPeriods.Thursday),
    Friday: String(defaults.dayPeriods.Friday),
    Saturday: String(defaults.dayPeriods.Saturday),
  });
  const [startTime, setStartTime] = useState(defaults.startTime);
  const [periodDurationStr, setPeriodDurationStr] = useState(
    String(defaults.periodDurationMin)
  );
  const [tiffinAfterPeriod, setTiffinAfterPeriod] = useState(defaults.tiffinAfterPeriod);
  const [tiffinDurationStr, setTiffinDurationStr] = useState(
    String(defaults.tiffinDurationMin)
  );
  const [periodTimings, setPeriodTimings] = useState<PeriodSlotTiming[]>(
    defaults.periodTimings
  );

  const [whatsappGroupName, setWhatsappGroupName] = useState(defaults.whatsappGroupName);
  const [whatsappGroupLink, setWhatsappGroupLink] = useState(defaults.whatsappGroupLink);
  const [whatsappAutoSendEnabled, setWhatsappAutoSendEnabled] = useState(
    defaults.whatsappAutoSendEnabled
  );
  const [whatsappPrivacyApproved, setWhatsappPrivacyApproved] = useState(
    defaults.whatsappPrivacyApproved
  );

  const [morningReminderEnabled, setMorningReminderEnabled] = useState(
    defaults.morningReminderEnabled ?? false
  );
  const [morningReminderTime, setMorningReminderTime] = useState(
    defaults.morningReminderTime || '09:00'
  );
  const [optionalGmailId, setOptionalGmailId] = useState(defaults.optionalGmailId ?? '');

  const [error, setError] = useState('');
  const [backupNotice, setBackupNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const maxAllowedClasses = Math.max(1, 13 - startClassNumber);
  const numericTotalClasses = clampInt(totalClassesStr, 1, maxAllowedClasses, defaults.totalClasses);
  const numericSections = clampInt(sectionsPerClassStr, 1, 8, defaults.sectionsPerClass);
  const numericTeachers = clampInt(totalTeachersStr, 1, 150, defaults.totalTeachers);
  const numericPeriodDur = clampInt(periodDurationStr, 20, 90, defaults.periodDurationMin);
  const numericTiffinDur = clampInt(tiffinDurationStr, 10, 60, defaults.tiffinDurationMin);

  const numericDayPeriods: Record<DayOfWeek, number> = {
    Monday: clampInt(dayPeriodsStr.Monday, 1, 10, 7),
    Tuesday: clampInt(dayPeriodsStr.Tuesday, 1, 10, 7),
    Wednesday: clampInt(dayPeriodsStr.Wednesday, 1, 10, 7),
    Thursday: clampInt(dayPeriodsStr.Thursday, 1, 10, 7),
    Friday: clampInt(dayPeriodsStr.Friday, 1, 10, 7),
    Saturday: clampInt(dayPeriodsStr.Saturday, 1, 10, 4),
  };

  const maxDayPeriods = Math.max(...Object.values(numericDayPeriods), 1);

  const recalculateTimings = (
    nextMaxPeriods: number,
    nextStart: string,
    nextDuration: number,
    nextTiffinAfter: number,
    nextTiffinDuration: number
  ) => {
    setPeriodTimings(
      buildDefaultPeriodTimings(
        nextMaxPeriods,
        nextStart,
        nextDuration,
        nextTiffinAfter,
        nextTiffinDuration
      )
    );
  };

  const handleSchoolTypeChange = (nextType: SchoolType) => {
    setSchoolType(nextType);
    const cfg = SCHOOL_TYPES.find((t) => t.value === nextType);
    if (cfg) {
      setStartClassNumber(cfg.startClassNumber);
      setTotalClassesStr(String(cfg.defaultTotalClasses));
    }
  };

  const handleNumericTextChange = (
    raw: string,
    setter: (v: string) => void
  ) => {
    // Allow empty string or digits only
    if (raw === '' || /^\d+$/.test(raw)) {
      setter(raw);
    }
  };

  const handleDayPeriodInputChange = (day: DayOfWeek, raw: string) => {
    if (raw !== '' && !/^\d+$/.test(raw)) return;
    setDayPeriodsStr((prev) => ({ ...prev, [day]: raw }));
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 10) {
      const next = { ...numericDayPeriods, [day]: parsed };
      const newMax = Math.max(...Object.values(next), 1);
      if (newMax !== periodTimings.length) {
        recalculateTimings(
          newMax,
          startTime,
          numericPeriodDur,
          tiffinAfterPeriod,
          numericTiffinDur
        );
      }
    }
  };

  const handleDayPeriodBlur = (day: DayOfWeek) => {
    const safeVal = clampInt(dayPeriodsStr[day], 1, 10, day === 'Saturday' ? 4 : 7);
    setDayPeriodsStr((prev) => ({ ...prev, [day]: String(safeVal) }));
    const next = { ...numericDayPeriods, [day]: safeVal };
    const newMax = Math.max(...Object.values(next), 1);
    if (newMax !== periodTimings.length) {
      recalculateTimings(
        newMax,
        startTime,
        numericPeriodDur,
        tiffinAfterPeriod,
        numericTiffinDur
      );
    }
  };

  const handleTimingFieldChange = (
    periodNumber: number,
    field: 'startTime' | 'endTime',
    value: string
  ) => {
    setPeriodTimings((prev) =>
      prev.map((slot) =>
        slot.periodNumber === periodNumber ? { ...slot, [field]: value } : slot
      )
    );
  };

  const previewProfile: SchoolProfile = {
    id: 1,
    schoolName,
    schoolType,
    headRole,
    headName,
    totalClasses: numericTotalClasses,
    startClassNumber,
    sectionsPerClass: numericSections,
    totalTeachers: numericTeachers,
    dayPeriods: numericDayPeriods,
    periodDurationMin: numericPeriodDur,
    startTime,
    tiffinAfterPeriod,
    tiffinDurationMin: numericTiffinDur,
    periodTimings,
    whatsappGroupName,
    whatsappGroupLink,
    whatsappAutoSendEnabled,
    whatsappPrivacyApproved,
    morningReminderEnabled,
    morningReminderTime,
    optionalGmailId,
    updatedAt: new Date().toISOString(),
  };

  const tiffinRange = getTiffinTimeRange(previewProfile);
  const previewClasses = generateClassLabels(numericTotalClasses, startClassNumber);

  const handleExportJsonBackup = async () => {
    try {
      const jsonText = await exportFullBackupJson();
      const mode = await saveOrShareBackupJson(jsonText, schoolName);
      setBackupNotice({
        type: 'success',
        text:
          mode === 'shared'
            ? 'Offline backup JSON exported via Android Share sheet.'
            : 'Offline backup JSON downloaded safely to your device.',
      });
    } catch (err) {
      console.error(err);
      setBackupNotice({
        type: 'error',
        text: 'Could not export local JSON backup.',
      });
    }
  };

  const handleImportJsonBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importFullBackupJson(text);
      if (onBackupRestored) {
        await onBackupRestored();
      }
      setBackupNotice({
        type: 'success',
        text: `Restored backup from "${file.name}" into local SQLite.`,
      });
    } catch (err) {
      setBackupNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Invalid backup file selected.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolName.trim()) {
      setError('School Name is required.');
      return;
    }
    if (!headName.trim()) {
      setError('Head Teacher (HT) or Teacher-in-Charge (TIC) Name is required.');
      return;
    }
    if (whatsappAutoSendEnabled && !whatsappPrivacyApproved) {
      setError(
        'Please confirm Admin privacy approval before enabling automatic WhatsApp Group delivery.'
      );
      return;
    }

    // Clamp & normalize display strings cleanly before saving
    const finalClasses = clampInt(totalClassesStr, 1, maxAllowedClasses, 1);
    const finalSections = clampInt(sectionsPerClassStr, 1, 8, 1);
    const finalTeachers = clampInt(totalTeachersStr, 1, 150, 1);
    const finalPeriodDur = clampInt(periodDurationStr, 20, 90, 40);
    const finalTiffinDur = clampInt(tiffinDurationStr, 10, 60, 30);

    setTotalClassesStr(String(finalClasses));
    setSectionsPerClassStr(String(finalSections));
    setTotalTeachersStr(String(finalTeachers));
    setPeriodDurationStr(String(finalPeriodDur));
    setTiffinDurationStr(String(finalTiffinDur));

    const finalProfile: SchoolProfile = {
      ...previewProfile,
      schoolName: schoolName.trim(),
      headName: headName.trim(),
      totalClasses: finalClasses,
      sectionsPerClass: finalSections,
      totalTeachers: finalTeachers,
      periodDurationMin: finalPeriodDur,
      tiffinDurationMin: finalTiffinDur,
      whatsappGroupName: whatsappGroupName.trim(),
      whatsappGroupLink: whatsappGroupLink.trim(),
      optionalGmailId: optionalGmailId.trim(),
    };

    setError('');
    setSaving(true);
    try {
      await scheduleMorningReminderNotification(finalProfile);
      await onSave(finalProfile);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={
        isFirstSetup
          ? 'pb-alpana-shell min-h-screen bg-slate-50 py-6 px-4 sm:px-6 relative overflow-x-hidden'
          : ''
      }
    >
      {isFirstSetup && <PageAlponaBackground page="school-profile" />}
      <div className="max-w-3xl mx-auto relative z-10">
        {isFirstSetup && (
          <>
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white/95 backdrop-blur-xs rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs">
              <BrandLogo size="md" subtitle="First-Time School Profile Setup" />
              <div className="text-xs text-slate-600 font-medium">
                Smart defaults pre-filled · Edit any field anytime
              </div>
            </div>
            <PageAlponaDivider page="school-profile" label="First-Time School Setup" />
          </>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          {/* Section 1: School Identity, School Type & Leadership */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div>
              <h2 className="text-lg font-display font-bold text-slate-900">
                School Identity, Category & Head
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Stored offline on your Android device in local SQLite
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  School Name *
                </label>
                <input
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="Enter full school name"
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  School Type *
                </label>
                <select
                  value={schoolType}
                  onChange={(e) => handleSchoolTypeChange(e.target.value as SchoolType)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                >
                  {SCHOOL_TYPES.map((st) => (
                    <option key={st.value} value={st.value}>
                      {st.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  {schoolType === 'Primary'
                    ? 'Primary mode enables PP–IV/V & multi-subject teacher preferences (no Streams).'
                    : 'Auto-syncs class labels & subject rules across the entire app.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Head Role *
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                  {(['HT', 'TIC'] as const).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setHeadRole(role)}
                      className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors ${
                        headRole === role
                          ? 'bg-indigo-700 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  {headRole === 'HT'
                    ? 'Head Teacher (HT) Name *'
                    : 'Teacher-in-Charge (TIC) Name *'}
                </label>
                <input
                  type="text"
                  value={headName}
                  onChange={(e) => setHeadName(e.target.value)}
                  placeholder={`Enter ${headRole} full name`}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  required
                />
              </div>
            </div>
          </section>

          {/* Section 2: Classes, Sections & Staff Strength (Clearable Numeric Inputs) */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-display font-bold text-slate-900">
                  Classes, Sections & Staff Capacity
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Classes active: {previewClasses.join(', ')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Starting Class
                </label>
                <select
                  value={startClassNumber}
                  onChange={(e) => {
                    const nextStart = Number(e.target.value);
                    const maxAllowed = Math.max(1, 13 - nextStart);
                    setStartClassNumber(nextStart);
                    if (numericTotalClasses > maxAllowed) {
                      setTotalClassesStr(String(maxAllowed));
                    }
                  }}
                  className="w-full min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                >
                  <option value={0}>Class PP (Pre-Primary)</option>
                  <option value={1}>Class I (Primary–HS)</option>
                  <option value={5}>Class V (V–X / V–XII)</option>
                  <option value={6}>Class VI (VI–XII)</option>
                  <option value={9}>Class IX (IX–XII)</option>
                  <option value={11}>Class XI (HS XI–XII)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Total Classes (Max {maxAllowedClasses}) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={totalClassesStr}
                  onChange={(e) => handleNumericTextChange(e.target.value, setTotalClassesStr)}
                  onBlur={() =>
                    setTotalClassesStr(
                      String(clampInt(totalClassesStr, 1, maxAllowedClasses, 1))
                    )
                  }
                  placeholder="1–13"
                  className="w-full min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Sections / Class *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={sectionsPerClassStr}
                  onChange={(e) =>
                    handleNumericTextChange(e.target.value, setSectionsPerClassStr)
                  }
                  onBlur={() =>
                    setSectionsPerClassStr(String(clampInt(sectionsPerClassStr, 1, 8, 1)))
                  }
                  placeholder="1–8"
                  className="w-full min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Total Teachers *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={totalTeachersStr}
                  onChange={(e) => handleNumericTextChange(e.target.value, setTotalTeachersStr)}
                  onBlur={() =>
                    setTotalTeachersStr(String(clampInt(totalTeachersStr, 1, 150, 1)))
                  }
                  placeholder="e.g. 14"
                  className="w-full min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>
          </section>

          {/* Section 3: Day-Wise Periods, Timings & Tiffin Break */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
            <div>
              <h2 className="text-lg font-display font-bold text-slate-900">
                Day-Wise Periods, Bell Timings & Tiffin
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Customize periods per weekday, start time, and Tiffin break (clear & type freely)
              </p>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-700 mb-2">
                Number of Periods per Day (Monday – Saturday)
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {DAYS_OF_WEEK.map((day) => (
                  <div
                    key={day}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-center"
                  >
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {SHORT_DAY_LABELS[day]}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={dayPeriodsStr[day]}
                      onChange={(e) => handleDayPeriodInputChange(day, e.target.value)}
                      onBlur={() => handleDayPeriodBlur(day)}
                      className="w-full min-h-[40px] px-2 py-1 rounded-lg border border-slate-300 bg-white text-center text-sm font-bold text-slate-900 tabular-nums"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  School Start Time
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => {
                    const v = e.target.value || '11:00';
                    setStartTime(v);
                    recalculateTimings(
                      maxDayPeriods,
                      v,
                      numericPeriodDur,
                      tiffinAfterPeriod,
                      numericTiffinDur
                    );
                  }}
                  className="w-full min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Period Duration (min)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={periodDurationStr}
                  onChange={(e) =>
                    handleNumericTextChange(e.target.value, setPeriodDurationStr)
                  }
                  onBlur={() => {
                    const safe = clampInt(periodDurationStr, 20, 90, 40);
                    setPeriodDurationStr(String(safe));
                    recalculateTimings(
                      maxDayPeriods,
                      startTime,
                      safe,
                      tiffinAfterPeriod,
                      numericTiffinDur
                    );
                  }}
                  className="w-full min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tiffin After Period
                </label>
                <select
                  value={tiffinAfterPeriod}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setTiffinAfterPeriod(v);
                    recalculateTimings(
                      maxDayPeriods,
                      startTime,
                      numericPeriodDur,
                      v,
                      numericTiffinDur
                    );
                  }}
                  className="w-full min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                >
                  <option value={0}>No Tiffin Break</option>
                  {Array.from({ length: Math.max(1, maxDayPeriods - 1) }, (_, i) => i + 1).map(
                    (p) => (
                      <option key={p} value={p}>
                        After Period {p}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tiffin Duration (min)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  disabled={tiffinAfterPeriod === 0}
                  value={tiffinDurationStr}
                  onChange={(e) =>
                    handleNumericTextChange(e.target.value, setTiffinDurationStr)
                  }
                  onBlur={() => {
                    const safe = clampInt(tiffinDurationStr, 10, 60, 30);
                    setTiffinDurationStr(String(safe));
                    recalculateTimings(
                      maxDayPeriods,
                      startTime,
                      numericPeriodDur,
                      tiffinAfterPeriod,
                      safe
                    );
                  }}
                  className="w-full min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm tabular-nums disabled:opacity-50"
                />
              </div>
            </div>

            {/* Editable Period Slot Timings */}
            <div className="pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <Clock className="w-4 h-4 text-indigo-600" />
                  <span>Period & Tiffin Slot Timings (Tap any slot to fine-tune)</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    recalculateTimings(
                      maxDayPeriods,
                      startTime,
                      numericPeriodDur,
                      tiffinAfterPeriod,
                      numericTiffinDur
                    )
                  }
                  className="text-xs font-semibold text-indigo-700 hover:underline min-h-[36px] px-2"
                >
                  Auto-Recalculate
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {periodTimings.map((slot) => (
                  <React.Fragment key={slot.periodNumber}>
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 bg-slate-50/70">
                      <span className="text-xs font-bold text-slate-800 w-16 tabular-nums">
                        Period {slot.periodNumber}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="time"
                          value={slot.startTime}
                          onChange={(e) =>
                            handleTimingFieldChange(
                              slot.periodNumber,
                              'startTime',
                              e.target.value
                            )
                          }
                          className="min-h-[36px] px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs tabular-nums"
                        />
                        <span className="text-slate-400 text-xs">–</span>
                        <input
                          type="time"
                          value={slot.endTime}
                          onChange={(e) =>
                            handleTimingFieldChange(
                              slot.periodNumber,
                              'endTime',
                              e.target.value
                            )
                          }
                          className="min-h-[36px] px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs tabular-nums"
                        />
                      </div>
                    </div>

                    {slot.periodNumber === tiffinAfterPeriod && tiffinRange && (
                      <div className="sm:col-span-2 flex items-center justify-between rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
                        <span>Tiffin / Lunch Break ({numericTiffinDur} min)</span>
                        <span className="tabular-nums">
                          {formatTime12Hour(tiffinRange.start)} –{' '}
                          {formatTime12Hour(tiffinRange.end)}
                        </span>
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </section>

          {/* Section 4: Scheduled Morning Reminder (Offline Android Notification) */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5 text-indigo-700" />
              </div>
              <div>
                <h2 className="text-lg font-display font-bold text-slate-900">
                  Scheduled Daily Morning Reminder (Offline)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Reminds {headRole} / Admin every morning on the Android device to open the app, review today&apos;s routine, and mark absent teachers (works completely offline).
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-slate-50 border border-slate-200 p-4">
              <label className="flex items-center gap-3 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={morningReminderEnabled}
                  onChange={(e) => setMorningReminderEnabled(e.target.checked)}
                  className="w-5 h-5 rounded border-slate-300 text-indigo-700"
                />
                <span className="text-sm font-semibold text-slate-800">
                  Enable Daily Morning Reminder Notification
                </span>
              </label>

              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-600">
                  Reminder Time:
                </label>
                <input
                  type="time"
                  disabled={!morningReminderEnabled}
                  value={morningReminderTime}
                  onChange={(e) => setMorningReminderTime(e.target.value || '09:00')}
                  className="min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold tabular-nums disabled:opacity-50"
                />
              </div>
            </div>
          </section>

          {/* Section 5: Optional Admin Contact Note & Offline Local Backup / Restore */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5 text-slate-700" />
              </div>
              <div>
                <h2 className="text-lg font-display font-bold text-slate-900">
                  Offline Backup & Restore (Optional Gmail Note)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  PB School Routine runs 100% offline without Google Drive cloud sign-in. Export or restore a local <code className="font-mono">.json</code> backup file anytime.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Admin Gmail ID (Optional Local Reference Only)
              </label>
              <input
                type="email"
                value={optionalGmailId}
                onChange={(e) => setOptionalGmailId(e.target.value)}
                placeholder="optional-school-admin@gmail.com (not linked to Google Drive)"
                className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            {!isFirstSetup && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleExportJsonBackup}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Export Offline Backup (.json)</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-2"
                >
                  <Upload className="w-4 h-4" />
                  <span>Restore Backup (.json)</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJsonBackup}
                  className="hidden"
                />
              </div>
            )}

            {backupNotice && (
              <div
                className={`rounded-xl px-4 py-2.5 text-xs font-semibold border ${
                  backupNotice.type === 'success'
                    ? 'bg-green-50 border-green-200 text-green-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                {backupNotice.text}
              </div>
            )}
          </section>

          {/* Section 6: Single Teachers' WhatsApp Group Setup */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-green-50 border border-green-200 flex items-center justify-center shrink-0">
                <MessageSquare className="w-5 h-5 text-green-700" />
              </div>
              <div>
                <h2 className="text-lg font-display font-bold text-slate-900">
                  Teachers&apos; WhatsApp Group (Group-Only Alerts)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Routine updates & daily proxy charts are shared ONLY with this single configured School Teachers&apos; WhatsApp Group — never automatic bulk messages to every teacher.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Teachers&apos; WhatsApp Group Name
                </label>
                <input
                  type="text"
                  value={whatsappGroupName}
                  onChange={(e) => setWhatsappGroupName(e.target.value)}
                  placeholder="e.g. PB High School Teachers Group"
                  className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Group Invite Link or Group ID (Optional)
                </label>
                <input
                  type="text"
                  value={whatsappGroupLink}
                  onChange={(e) => setWhatsappGroupLink(e.target.value)}
                  placeholder="https://chat.whatsapp.com/..."
                  className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-3">
              <div className="flex items-start gap-2.5 text-xs text-slate-600">
                <Wifi className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span>
                  <strong>Internet & Privacy Notice:</strong> All school data stays offline on this device. Sending proxy charts or routine updates to WhatsApp requires an active internet connection and transmits only the routine/proxy summary externally to your chosen Teachers&apos; WhatsApp Group.
                </span>
              </div>

              <label className="flex items-start gap-3 cursor-pointer min-h-[44px] py-1">
                <input
                  type="checkbox"
                  checked={whatsappPrivacyApproved}
                  onChange={(e) => setWhatsappPrivacyApproved(e.target.checked)}
                  className="mt-0.5 w-5 h-5 rounded border-slate-300 text-indigo-700 focus:ring-indigo-600"
                />
                <span className="text-xs font-medium text-slate-800 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-green-700 shrink-0" />
                  <span>
                    Admin Privacy Approval: I authorize sharing routine & proxy updates externally with the configured Teachers&apos; WhatsApp Group when internet is available.
                  </span>
                </span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer min-h-[44px] py-1">
                <input
                  type="checkbox"
                  checked={whatsappAutoSendEnabled}
                  onChange={(e) => setWhatsappAutoSendEnabled(e.target.checked)}
                  className="w-5 h-5 rounded border-slate-300 text-indigo-700 focus:ring-indigo-600"
                />
                <span className="text-xs font-medium text-slate-800">
                  Prompt/Auto-send proxy & routine updates to Teachers&apos; WhatsApp Group after confirmation
                </span>
              </label>
            </div>
          </section>

          {/* Submit / Cancel Bar */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-1 pb-6">
            {onCancel && !isFirstSetup && (
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[48px] px-6 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-sm hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="min-h-[48px] px-6 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
            >
              {isFirstSetup ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>
                {saving
                  ? 'Saving to SQLite...'
                  : isFirstSetup
                    ? 'Save School Profile & Open Dashboard'
                    : 'Update School Profile'}
              </span>
            </button>
          </div>
        </form>

        {isFirstSetup && (
          <div className="mt-2 pb-8 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Info className="w-3.5 h-3.5" />
            <span>You can update all settings anytime from School Profile Update in the menu.</span>
          </div>
        )}
      </div>
    </div>
  );
};
