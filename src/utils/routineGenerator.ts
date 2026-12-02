import {
  CORE_BEFORE_TIFFIN_SUBJECTS,
  DAYS_OF_WEEK,
  SUBJECT_STREAM_MAP,
  areSubjectsRelated,
  doesClassMatchGroup,
  generateClassLabels,
  generateSectionLabels,
  isClassVToX,
} from '../constants/schoolConstants';
import type {
  ClassSubjectConfig,
  DayOfWeek,
  RoutineSettings,
  RoutineSlot,
  SchoolProfile,
  Teacher,
} from '../types/school';

export interface GenerationResult {
  slots: RoutineSlot[];
  warnings: string[];
  stats: {
    totalSlotsFilled: number;
    totalTargetSlots: number;
    teacherWeeklyCounts: Record<string, number>;
  };
}

function isTeacherAvailableOnDay(teacher: Teacher, day: DayOfWeek): boolean {
  if (teacher.role === 'HT' || teacher.role === 'TIC') {
    return teacher.takesRegularClasses && teacher.regularDays.includes(day);
  }
  if (teacher.role === 'PART TIMER') {
    if (teacher.partTimerMode === 'specific_days') {
      return teacher.partTimerDays.includes(day);
    }
    return true;
  }
  return true;
}

function normalizeActivitySubject(subject: string): 'sports' | 'computer' | 'drawing' | null {
  const lower = subject.toLowerCase();
  if (lower.includes('physical education') || lower.includes('sports')) return 'sports';
  if (lower.includes('computer')) return 'computer';
  if (lower.includes('drawing') || lower.includes('art')) return 'drawing';
  return null;
}

function seededShuffle<T>(arr: T[], seedOffset: number): T[] {
  const copy = [...arr];
  let seed = seedOffset + 137;
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateAutoRoutine(
  profile: SchoolProfile,
  teachers: Teacher[],
  classSubjectsList: ClassSubjectConfig[],
  settings: RoutineSettings,
  lockedSlots: RoutineSlot[] = []
): GenerationResult {
  const warnings: string[] = [];
  const classLabels = generateClassLabels(profile.totalClasses, profile.startClassNumber);
  const sectionLabels = generateSectionLabels(profile.sectionsPerClass);

  const eligibleTeachers = teachers.filter((t) => {
    if (t.role === 'HT' || t.role === 'TIC') {
      return t.takesRegularClasses && t.regularDays.length > 0;
    }
    return true;
  });

  if (eligibleTeachers.length === 0 && lockedSlots.length === 0) {
    return {
      slots: [],
      warnings: [
        'No eligible teachers available for regular classes. Add teachers or opt-in HT/TIC regular classes first.',
      ],
      stats: { totalSlotsFilled: 0, totalTargetSlots: 0, teacherWeeklyCounts: {} },
    };
  }

  const subjectMap = new Map<string, string[]>();
  for (const cs of classSubjectsList) {
    subjectMap.set(cs.classLabel, cs.subjects);
  }

  const teacherBusyAt = new Set<string>(); // `${day}|${period}|${teacherId}`
  const teacherSubjectInClassSec = new Map<string, string>();
  const subjectTeachersSameDay = new Map<string, string>();
  const teacherWeeklyCount = new Map<string, number>();
  const teacherDailyCount = new Map<string, number>();
  const teacherDayPeriods = new Map<string, Set<number>>(); // `${teacherId}|${day}` -> Set<period>
  const classSectionWeeklySubjectCount = new Map<string, number>();

  for (const t of teachers) {
    teacherWeeklyCount.set(t.id, 0);
    for (const d of DAYS_OF_WEEK) {
      teacherDailyCount.set(`${t.id}|${d}`, 0);
      teacherDayPeriods.set(`${t.id}|${d}`, new Set());
    }
  }

  const slots: RoutineSlot[] = [];
  const now = new Date().toISOString();
  const lockedCellKeys = new Set<string>();

  function recordSlotState(slot: RoutineSlot) {
    slots.push(slot);
    teacherBusyAt.add(`${slot.day}|${slot.periodNumber}|${slot.teacherId}`);
    if (!teacherSubjectInClassSec.has(`${slot.teacherId}|${slot.classLabel}|${slot.section}`)) {
      teacherSubjectInClassSec.set(
        `${slot.teacherId}|${slot.classLabel}|${slot.section}`,
        slot.subject
      );
    }
    subjectTeachersSameDay.set(
      `${slot.day}|${slot.classLabel}|${slot.section}|${slot.subject}`,
      slot.teacherId
    );
    teacherWeeklyCount.set(slot.teacherId, (teacherWeeklyCount.get(slot.teacherId) ?? 0) + 1);
    teacherDailyCount.set(
      `${slot.teacherId}|${slot.day}`,
      (teacherDailyCount.get(`${slot.teacherId}|${slot.day}`) ?? 0) + 1
    );
    const pSet = teacherDayPeriods.get(`${slot.teacherId}|${slot.day}`) ?? new Set<number>();
    pSet.add(slot.periodNumber);
    teacherDayPeriods.set(`${slot.teacherId}|${slot.day}`, pSet);

    const csKey = `${slot.classLabel}|${slot.section}|${slot.subject}`;
    classSectionWeeklySubjectCount.set(
      csKey,
      (classSectionWeeklySubjectCount.get(csKey) ?? 0) + 1
    );
  }

  // Step 0: Preserve all locked slots untouched!
  for (const locked of lockedSlots) {
    const cleanLocked: RoutineSlot = { ...locked, isLocked: true };
    recordSlotState(cleanLocked);
    lockedCellKeys.add(`${locked.day}|${locked.periodNumber}|${locked.classLabel}|${locked.section}`);
  }

  function wouldCreateThreeConsecutive(
    teacherId: string,
    day: DayOfWeek,
    period: number
  ): boolean {
    const pSet = teacherDayPeriods.get(`${teacherId}|${day}`);
    if (!pSet || pSet.size < 2) return false;
    const has = (p: number) => pSet.has(p);
    return (
      (has(period - 2) && has(period - 1)) ||
      (has(period - 1) && has(period + 1)) ||
      (has(period + 1) && has(period + 2))
    );
  }

  const classSections: Array<{ classLabel: string; section: string }> = [];
  for (const classLabel of classLabels) {
    for (const section of sectionLabels) {
      classSections.push({ classLabel, section });
    }
  }

  function scoreCandidate(
    teacher: Teacher,
    subject: string,
    classLabel: string,
    section: string,
    day: DayOfWeek,
    period: number,
    relaxLevel: 0 | 1 | 2 | 3
  ): number | null {
    if (!isTeacherAvailableOnDay(teacher, day)) return null;
    if (teacherBusyAt.has(`${day}|${period}|${teacher.id}`)) return null;

    // Hard safety constraint: No 3 consecutive periods unless extreme desperation level 3
    if (wouldCreateThreeConsecutive(teacher.id, day, period) && relaxLevel < 3) {
      return null;
    }

    if (
      teacher.role === 'PART TIMER' &&
      teacher.partTimerMode === 'all_days_fixed' &&
      teacher.partTimerFixedClasses.length > 0 &&
      relaxLevel < 2
    ) {
      const targetKey = `${classLabel}-${section}`;
      const shortKey = `${classLabel.replace(/^Class\s+/i, '')}-${section}`;
      if (
        !teacher.partTimerFixedClasses.includes(targetKey) &&
        !teacher.partTimerFixedClasses.includes(shortKey) &&
        !teacher.partTimerFixedClasses.includes(classLabel)
      ) {
        return null;
      }
    }

    const existingSubj = teacherSubjectInClassSec.get(
      `${teacher.id}|${classLabel}|${section}`
    );
    if (existingSubj && existingSubj !== subject && relaxLevel < 2) {
      return null;
    }

    // Never two different teachers for the same subject in the same class on the SAME day
    const sameDayTeacher = subjectTeachersSameDay.get(
      `${day}|${classLabel}|${section}|${subject}`
    );
    if (sameDayTeacher && sameDayTeacher !== teacher.id) {
      return null;
    }

    const isPrimaryMode = profile.schoolType === 'Primary';
    const preferredMatch =
      isPrimaryMode &&
      teacher.preferredSubjects.some((ps) => ps.toLowerCase() === subject.toLowerCase());
    const exactSubjectMatch =
      !isPrimaryMode &&
      teacher.appointmentSubject.toLowerCase() === subject.toLowerCase();
    const relatedMatch =
      !isPrimaryMode && areSubjectsRelated(teacher.appointmentSubject, subject);
    const classGroupMatch = doesClassMatchGroup(classLabel, teacher.classGroup);
    const subjectStream = SUBJECT_STREAM_MAP[subject];
    const streamMatch = subjectStream ? teacher.stream === subjectStream : false;

    if (relaxLevel === 0 && !(exactSubjectMatch || preferredMatch)) {
      return null;
    }
    if (
      relaxLevel === 1 &&
      !(exactSubjectMatch || preferredMatch || relatedMatch || streamMatch)
    ) {
      return null;
    }

    let score = 0;
    if (exactSubjectMatch || preferredMatch) score += 1000;
    else if (relatedMatch) score += 450;
    if (classGroupMatch) score += 260;
    if (streamMatch) score += 180;
    if (existingSubj === subject) score += 90;

    // HIGHEST PRIORITY BALANCE: nearly equal daily AND weekly classes across all teachers
    const weekly = teacherWeeklyCount.get(teacher.id) ?? 0;
    const daily = teacherDailyCount.get(`${teacher.id}|${day}`) ?? 0;
    score -= weekly * 75;
    score -= daily * 190;

    if (wouldCreateThreeConsecutive(teacher.id, day, period)) {
      score -= 1500;
    }

    if (
      period === 1 &&
      teacher.assignedClass === classLabel &&
      teacher.assignedSection === section
    ) {
      score += 110;
    }

    return score;
  }

  function findBestTeacherFor(
    subject: string,
    classLabel: string,
    section: string,
    day: DayOfWeek,
    period: number,
    seed: number
  ): { teacher: Teacher; usedFallback: boolean; fallbackReason?: string } | null {
    const shuffled = seededShuffle(eligibleTeachers, seed);
    for (const relaxLevel of [0, 1, 2, 3] as const) {
      let best: Teacher | null = null;
      let bestScore = -Infinity;
      for (const candidate of shuffled) {
        const s = scoreCandidate(
          candidate,
          subject,
          classLabel,
          section,
          day,
          period,
          relaxLevel
        );
        if (s !== null && s > bestScore) {
          bestScore = s;
          best = candidate;
        }
      }
      if (best) {
        if (
          relaxLevel === 1 &&
          best.appointmentSubject.toLowerCase() !== subject.toLowerCase() &&
          !best.preferredSubjects.some((ps) => ps.toLowerCase() === subject.toLowerCase())
        ) {
          return {
            teacher: best,
            usedFallback: true,
            fallbackReason: `Related/stream flexibility (${best.stream}) used for ${subject} in ${classLabel}-${section}`,
          };
        }
        if (relaxLevel >= 2) {
          return {
            teacher: best,
            usedFallback: true,
            fallbackReason: `Balanced fallback assigned ${best.name} to ${subject} in ${classLabel}-${section}`,
          };
        }
        return { teacher: best, usedFallback: false };
      }
    }
    return null;
  }

  // Class V–X weekly 1 day each for Sports, Computer, Drawing (controlled by toggles)
  const reservedActivitySlots = new Map<string, string>();
  const activitySubjectsToPlace: Array<{ key: 'sports' | 'computer' | 'drawing'; label: string }> = [];
  if (settings.allowSportsVX) {
    activitySubjectsToPlace.push({ key: 'sports', label: 'Physical Education' });
  }
  if (settings.allowComputerVX) {
    activitySubjectsToPlace.push({ key: 'computer', label: 'Computer Science/Application' });
  }
  if (settings.allowDrawingVX) {
    activitySubjectsToPlace.push({ key: 'drawing', label: 'Art/Drawing' });
  }

  if (profile.schoolType !== 'Primary') {
    classSections.forEach(({ classLabel, section }, csIdx) => {
      if (!isClassVToX(classLabel)) return;
      const classSubjs = subjectMap.get(classLabel) ?? [];
      activitySubjectsToPlace.forEach((act, actIdx) => {
        const matchedName =
          classSubjs.find((s) => normalizeActivitySubject(s) === act.key) ?? act.label;
        const alreadyLocked = slots.some(
          (sl) =>
            sl.classLabel === classLabel &&
            sl.section === section &&
            normalizeActivitySubject(sl.subject) === act.key
        );
        if (alreadyLocked) return;

        for (let offset = 0; offset < DAYS_OF_WEEK.length; offset++) {
          const day = DAYS_OF_WEEK[(csIdx + actIdx * 2 + offset) % DAYS_OF_WEEK.length];
          const maxP = profile.dayPeriods[day] ?? 7;
          const candidatePeriod = Math.min(
            maxP,
            Math.max(1, profile.tiffinAfterPeriod + 1 + (actIdx % 2))
          );
          const slotKey = `${day}|${candidatePeriod}|${classLabel}|${section}`;
          if (!reservedActivitySlots.has(slotKey) && !lockedCellKeys.has(slotKey)) {
            reservedActivitySlots.set(slotKey, matchedName);
            break;
          }
        }
      });
    });
  }

  const fallbackWarningSet = new Set<string>();
  const usedCellSet = new Set<string>(lockedCellKeys);

  // Place V-X activity slots
  for (const [key, activitySubject] of reservedActivitySlots.entries()) {
    const [dayStr, periodStr, classLabel, section] = key.split('|');
    const day = dayStr as DayOfWeek;
    const period = Number(periodStr);
    const maxP = profile.dayPeriods[day] ?? 0;
    if (period > maxP || usedCellSet.has(key)) continue;

    const picked = findBestTeacherFor(
      activitySubject,
      classLabel,
      section,
      day,
      period,
      period * 17 + classLabel.length
    );
    if (picked) {
      recordSlotState({
        id: `slot_${day}_${period}_${classLabel}_${section}_0`,
        day,
        periodNumber: period,
        classLabel,
        section,
        subject: activitySubject,
        teacherId: picked.teacher.id,
        isManual: false,
        isLocked: false,
        parallelGroupIndex: 0,
        updatedAt: now,
      });
      usedCellSet.add(key);
    }
  }

  let totalTargetSlots = lockedCellKeys.size;

  // Schedule remaining periods with flexible day-wise rotation & core-before-tiffin preference
  DAYS_OF_WEEK.forEach((day, dayIdx) => {
    const periodsOnDay = profile.dayPeriods[day] ?? 0;
    for (let p = 1; p <= periodsOnDay; p++) {
      const isBeforeTiffin = p <= profile.tiffinAfterPeriod || profile.tiffinAfterPeriod === 0;
      const rotatedCS = [
        ...classSections.slice((dayIdx + p) % classSections.length),
        ...classSections.slice(0, (dayIdx + p) % classSections.length),
      ];

      for (const { classLabel, section } of rotatedCS) {
        const cellKey = `${day}|${p}|${classLabel}|${section}`;
        if (usedCellSet.has(cellKey)) {
          totalTargetSlots += 1;
          continue;
        }
        totalTargetSlots += 1;

        const rawSubjects = subjectMap.get(classLabel) ?? ['Bengali', 'English', 'Mathematics'];
        const allowedSubjects = rawSubjects.filter((subj) => {
          if (!isClassVToX(classLabel)) return true;
          const act = normalizeActivitySubject(subj);
          if (act === 'sports' && !settings.allowSportsVX) return false;
          if (act === 'computer' && !settings.allowComputerVX) return false;
          if (act === 'drawing' && !settings.allowDrawingVX) return false;
          return true;
        });

        const subjectsPool = allowedSubjects.length > 0 ? allowedSubjects : rawSubjects;
        const todaySubjectsInClass = new Set(
          slots
            .filter(
              (s) => s.day === day && s.classLabel === classLabel && s.section === section
            )
            .map((s) => s.subject)
        );

        const rankedSubjects = seededShuffle(
          subjectsPool,
          dayIdx * 31 + p * 7 + section.charCodeAt(0)
        ).sort((a, b) => {
          const aToday = todaySubjectsInClass.has(a) ? 1 : 0;
          const bToday = todaySubjectsInClass.has(b) ? 1 : 0;
          if (aToday !== bToday) return aToday - bToday;

          const aCore = CORE_BEFORE_TIFFIN_SUBJECTS.has(a) ? 1 : 0;
          const bCore = CORE_BEFORE_TIFFIN_SUBJECTS.has(b) ? 1 : 0;
          if (isBeforeTiffin && aCore !== bCore) return bCore - aCore;
          if (!isBeforeTiffin && aCore !== bCore) return aCore - bCore;

          const aWk = classSectionWeeklySubjectCount.get(`${classLabel}|${section}|${a}`) ?? 0;
          const bWk = classSectionWeeklySubjectCount.get(`${classLabel}|${section}|${b}`) ?? 0;
          return aWk - bWk;
        });

        let assigned = false;
        for (const subj of rankedSubjects) {
          const picked = findBestTeacherFor(
            subj,
            classLabel,
            section,
            day,
            p,
            dayIdx * 13 + p * 5
          );
          if (picked) {
            recordSlotState({
              id: `slot_${day}_${p}_${classLabel}_${section}_0`,
              day,
              periodNumber: p,
              classLabel,
              section,
              subject: subj,
              teacherId: picked.teacher.id,
              isManual: false,
              isLocked: false,
              parallelGroupIndex: 0,
              updatedAt: now,
            });
            usedCellSet.add(cellKey);
            if (picked.usedFallback && picked.fallbackReason) {
              fallbackWarningSet.add(picked.fallbackReason);
            }
            assigned = true;
            break;
          }
        }

        if (!assigned) {
          warnings.push(
            `No free teacher found for ${classLabel}-${section} on ${day} Period ${p}.`
          );
        }
      }
    }
  });

  const fallbackList = Array.from(fallbackWarningSet).slice(0, 6);
  const allWarnings = [...warnings.slice(0, 6), ...fallbackList];

  const teacherWeeklyCounts: Record<string, number> = {};
  for (const [tid, cnt] of teacherWeeklyCount.entries()) {
    teacherWeeklyCounts[tid] = cnt;
  }

  return {
    slots,
    warnings: allWarnings,
    stats: {
      totalSlotsFilled: slots.length,
      totalTargetSlots,
      teacherWeeklyCounts,
    },
  };
}
