import React, { useMemo, useRef, useState } from 'react';
import { BookOpen, Check, Info, Lock, Plus, School, X } from 'lucide-react';
import {
  DAYS_OF_WEEK,
  SHORT_DAY_LABELS,
  WB_INDIAN_SUBJECTS,
  formatTime12Hour,
  generateClassLabels,
  generateSectionLabels,
  getTiffinTimeRange,
  isClassVToX,
  isClassXIToXII,
} from '../constants/schoolConstants';
import type {
  ClassSubjectConfig,
  DrawerPage,
  RoutineSlot,
  SchoolProfile,
  Teacher,
} from '../types/school';

interface ClassSectionViewProps {
  profile: SchoolProfile;
  teachers: Teacher[];
  classSubjects: ClassSubjectConfig[];
  routineSlots: RoutineSlot[];
  onNavigate: (page: DrawerPage) => void;
}

export const ClassSectionView: React.FC<ClassSectionViewProps> = ({
  profile,
  teachers,
  classSubjects,
  routineSlots,
  onNavigate,
}) => {
  const classLabels = useMemo(
    () => generateClassLabels(profile.totalClasses, profile.startClassNumber),
    [profile.totalClasses, profile.startClassNumber]
  );
  const sectionLabels = useMemo(
    () => generateSectionLabels(profile.sectionsPerClass),
    [profile.sectionsPerClass]
  );

  const [selectedClass, setSelectedClass] = useState(classLabels[0] ?? 'Class V');
  const [selectedSection, setSelectedSection] = useState(sectionLabels[0] ?? 'A');

  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const classTeacher = teachers.find(
    (t) => t.assignedClass === selectedClass && t.assignedSection === selectedSection
  );

  const subjectsForClass =
    classSubjects.find((cs) => cs.classLabel === selectedClass)?.subjects ?? [];

  const maxPeriods = Math.max(...Object.values(profile.dayPeriods), 7);
  const tiffinRange = getTiffinTimeRange(profile);
  const timingMap = new Map(profile.periodTimings.map((pt) => [pt.periodNumber, pt]));

  const slotsForClassSection = routineSlots.filter(
    (s) => s.classLabel === selectedClass && s.section === selectedSection
  );

  return (
    <div className="space-y-5">
      {/* Class & Section Picker */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-display font-bold text-slate-900">
            Browse Class & Section
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('subjects')}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800"
          >
            Edit Subjects
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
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

        <div className="flex flex-wrap items-center gap-2 pt-1">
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
      </div>

      {/* Summary Cards: Class Teacher + Subjects */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-semibold text-slate-500">Assigned Class Teacher</div>
          {classTeacher ? (
            <div className="mt-2 flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm"
                style={{ backgroundColor: classTeacher.colorHex }}
              >
                {classTeacher.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div
                  className="text-base font-display font-bold"
                  style={{ color: classTeacher.colorHex }}
                >
                  {classTeacher.name}
                </div>
                <div className="text-xs text-slate-500">
                  {classTeacher.role} · {classTeacher.appointmentSubject}
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-2 text-sm text-slate-500 italic">
              Unassigned (assignable in Teacher Information)
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500">
              Subjects Taught in {selectedClass} ({subjectsForClass.length})
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5 text-sm font-medium text-slate-800">
            {subjectsForClass.length === 0 ? (
              <span className="text-slate-400">No subjects configured</span>
            ) : (
              subjectsForClass.map((s, idx) => (
                <React.Fragment key={s}>
                  <span>{s}</span>
                  {idx < subjectsForClass.length - 1 && (
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                  )}
                </React.Fragment>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Routine Display for Selected Class & Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-display font-bold text-slate-900">
              {selectedClass} - Section {selectedSection} Weekly Routine
            </h3>
            <p className="text-xs text-slate-500">
              Auto-synced from Auto Routine Maker, Manual Routine & Edit Routine
              {isClassXIToXII(selectedClass)
                ? ' · Supports parallel Class XI–XII subjects in the same period'
                : ''}
            </p>
          </div>
          {slotsForClassSection.length === 0 && (
            <button
              type="button"
              onClick={() => onNavigate('auto-routine')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold hover:bg-indigo-800"
            >
              Generate Routine
            </button>
          )}
        </div>

        {slotsForClassSection.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center space-y-2">
            <School className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="text-sm font-semibold text-slate-700">
              No routine generated for {selectedClass} - {selectedSection} yet
            </div>
            <p className="text-xs text-slate-500">
              Use Auto Routine Maker or Manual Routine from the menu to populate this timetable.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700">
                  <th className="p-2.5 text-left font-bold border border-slate-200 w-24">
                    Day
                  </th>
                  {Array.from({ length: maxPeriods }, (_, idx) => idx + 1).map((p) => {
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
                    <tr key={day} className="hover:bg-slate-50/50">
                      <td className="p-2.5 font-bold text-slate-800 border border-slate-200 bg-slate-50">
                        {SHORT_DAY_LABELS[day]}
                      </td>
                      {Array.from({ length: maxPeriods }, (_, idx) => idx + 1).map((p) => {
                        const cellSlots = slotsForClassSection
                          .filter((s) => s.day === day && s.periodNumber === p)
                          .sort(
                            (a, b) =>
                              (a.parallelGroupIndex ?? 0) - (b.parallelGroupIndex ?? 0)
                          );
                        return (
                          <React.Fragment key={p}>
                            <td className="p-2 border border-slate-200 text-center align-middle">
                              {p > dayMax ? (
                                <span className="text-slate-300">—</span>
                              ) : cellSlots.length > 0 ? (
                                <div className="space-y-1.5">
                                  {cellSlots.map((slot) => {
                                    const t = teacherMap.get(slot.teacherId);
                                    return (
                                      <div
                                        key={slot.id}
                                        className={
                                          cellSlots.length > 1
                                            ? 'border-b last:border-b-0 border-slate-200 pb-1 last:pb-0'
                                            : ''
                                        }
                                      >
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
        )}
      </div>
    </div>
  );
};

interface SubjectInformationViewProps {
  profile: SchoolProfile;
  classSubjects: ClassSubjectConfig[];
  customSubjects: string[];
  onSaveClassSubjects: (classLabel: string, subjects: string[]) => Promise<void>;
  onRegisterCustomSubject: (subjectName: string) => Promise<void>;
}

export const SubjectInformationView: React.FC<SubjectInformationViewProps> = ({
  profile,
  classSubjects,
  customSubjects,
  onSaveClassSubjects,
  onRegisterCustomSubject,
}) => {
  const classLabels = useMemo(
    () => generateClassLabels(profile.totalClasses, profile.startClassNumber),
    [profile.totalClasses, profile.startClassNumber]
  );

  const [selectedClass, setSelectedClass] = useState(classLabels[0] ?? 'Class V');
  const [customInput, setCustomInput] = useState('');
  const [showQuickCustomBox, setShowQuickCustomBox] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const customFieldRef = useRef<HTMLInputElement>(null);

  const allSelectableSubjects = useMemo(
    () => Array.from(new Set([...WB_INDIAN_SUBJECTS, ...customSubjects])),
    [customSubjects]
  );

  const currentSubjects = useMemo(
    () => classSubjects.find((cs) => cs.classLabel === selectedClass)?.subjects ?? [],
    [classSubjects, selectedClass]
  );

  const toggleSubject = async (subj: string) => {
    const exists = currentSubjects.includes(subj);
    const updated = exists
      ? currentSubjects.filter((s) => s !== subj)
      : [...currentSubjects, subj];
    await onSaveClassSubjects(selectedClass, updated);
    setSavedNotice(`Saved ${updated.length} subjects for ${selectedClass}`);
    setTimeout(() => setSavedNotice(''), 2000);
  };

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customInput.trim();
    if (!trimmed) return;
    await onRegisterCustomSubject(trimmed);
    if (!currentSubjects.includes(trimmed)) {
      const updated = [...currentSubjects, trimmed];
      await onSaveClassSubjects(selectedClass, updated);
    }
    setCustomInput('');
    setSavedNotice(`Added "${trimmed}" to ${selectedClass} & global subject list`);
    setTimeout(() => setSavedNotice(''), 2500);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-display font-bold text-slate-900">
              Subject Information by Class
            </h2>
            <p className="text-xs text-slate-500">
              Select a class to update its subjects — custom subjects sync across Teacher Info, Auto Routine, Manual Routine, & Edit Routine
            </p>
          </div>
          {savedNotice && (
            <span className="text-xs font-semibold text-green-700 bg-green-50 border border-green-200 px-3 py-1.5 rounded-xl">
              {savedNotice}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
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

        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-slate-600">
          <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
          <span>
            {isClassXIToXII(selectedClass)
              ? `${selectedClass} (Higher Secondary): Custom subjects such as Computer or Art can be added as full main/elective subjects and scheduled in parallel periods.`
              : isClassVToX(selectedClass)
                ? `${selectedClass} (V–X): Computer, Sports, and Drawing are managed via weekly activity permissions in Auto Routine Maker rather than forced daily core slots.`
                : `${selectedClass} (Primary): Flexible core & activity subjects tailored for young learners.`}
          </span>
        </div>
      </div>

      {/* Selected Class Active Subjects */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-indigo-700" />
            <h3 className="text-base font-display font-bold text-slate-900">
              Active Subjects for {selectedClass} ({currentSubjects.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowQuickCustomBox(true);
              setTimeout(() => customFieldRef.current?.focus(), 60);
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Custom Subject...</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {currentSubjects.map((subj) => (
            <button
              key={subj}
              type="button"
              onClick={() => toggleSubject(subj)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-semibold flex items-center gap-2 hover:bg-red-50 hover:border-red-200 hover:text-red-700 transition-colors"
              title="Tap to remove subject"
            >
              <span>{subj}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>

        {/* Toggle from Standard + Custom Subjects */}
        <div className="pt-4 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-600 mb-2.5">
            Tap to Add / Remove Standard & Custom Subjects:
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {allSelectableSubjects.map((subj) => {
              const active = currentSubjects.includes(subj);
              return (
                <button
                  key={subj}
                  type="button"
                  onClick={() => toggleSubject(subj)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? 'bg-indigo-700 text-white border-indigo-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{subj}</span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Add Custom Subject (auto-focused when triggered) */}
        <form
          onSubmit={handleAddCustom}
          className={`pt-3 border-t border-slate-100 flex gap-2 ${
            showQuickCustomBox ? 'ring-2 ring-indigo-300 rounded-xl p-2 bg-indigo-50/40' : ''
          }`}
        >
          <input
            ref={customFieldRef}
            type="text"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            placeholder="Enter custom subject (e.g. Work Education, Philosophy, Nutrition)"
            className="flex-1 min-h-[46px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
          <button
            type="submit"
            className="min-h-[46px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </form>
      </div>
    </div>
  );
};
