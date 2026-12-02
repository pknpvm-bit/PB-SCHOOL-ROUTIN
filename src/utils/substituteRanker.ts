import {
  SUBJECT_STREAM_MAP,
  doesClassMatchGroup,
} from '../constants/schoolConstants';
import type {
  DailyAbsence,
  DailyOverrideState,
  DailyProxy,
  DayOfWeek,
  RoutineSlot,
  SchoolProfile,
  SubstituteCandidate,
  Teacher,
} from '../types/school';

function checkThreeConsecutive(periods: Set<number>, candidatePeriod: number): boolean {
  return (
    (periods.has(candidatePeriod - 2) && periods.has(candidatePeriod - 1)) ||
    (periods.has(candidatePeriod - 1) && periods.has(candidatePeriod + 1)) ||
    (periods.has(candidatePeriod + 1) && periods.has(candidatePeriod + 2))
  );
}

export function rankSubstituteTeachers(params: {
  day: DayOfWeek;
  periodNumber: number;
  classLabel: string;
  section: string;
  subject: string;
  teachers: Teacher[];
  routineSlots: RoutineSlot[];
  absencesToday: DailyAbsence[];
  proxiesToday: DailyProxy[];
  profile: SchoolProfile;
  dailyOverride?: DailyOverrideState;
}): SubstituteCandidate[] {
  const {
    day,
    periodNumber,
    classLabel,
    subject,
    teachers,
    routineSlots,
    absencesToday,
    proxiesToday,
    profile,
    dailyOverride = { dateIso: '', offClasses: [], closesAfterTiffin: false },
  } = params;

  const absentIds = new Set(absencesToday.map((a) => a.teacherId));
  const offClassSet = new Set(dailyOverride.offClasses);
  const closesAfterTiffin =
    dailyOverride.closesAfterTiffin && profile.tiffinAfterPeriod > 0;

  const isSlotActive = (s: {
    classLabel: string;
    section: string;
    periodNumber: number;
  }) => {
    if (offClassSet.has(`${s.classLabel}-${s.section}`)) return false;
    if (closesAfterTiffin && s.periodNumber > profile.tiffinAfterPeriod) return false;
    return true;
  };

  const todaySlots = routineSlots.filter((s) => s.day === day);
  const activeTodaySlots = todaySlots.filter(isSlotActive);
  const activeProxiesToday = proxiesToday.filter(isSlotActive);
  const periodsToday = closesAfterTiffin
    ? Math.min(profile.dayPeriods[day] ?? 7, profile.tiffinAfterPeriod)
    : profile.dayPeriods[day] ?? 7;

  // Teachers already teaching an ACTIVE regular class or assigned a proxy in THIS period
  // Note: if a teacher's own scheduled class in this period was marked holiday/off, they are FREE now!
  const busyInThisPeriod = new Set<string>();
  for (const s of activeTodaySlots) {
    if (s.periodNumber === periodNumber) {
      busyInThisPeriod.add(s.teacherId);
    }
  }
  for (const p of activeProxiesToday) {
    if (p.periodNumber === periodNumber) {
      busyInThisPeriod.add(p.substituteTeacherId);
    }
  }

  const candidates: SubstituteCandidate[] = [];

  for (const teacher of teachers) {
    if (absentIds.has(teacher.id)) continue;

    if (
      teacher.role === 'PART TIMER' &&
      teacher.partTimerMode === 'specific_days' &&
      !teacher.partTimerDays.includes(day)
    ) {
      continue;
    }

    if (busyInThisPeriod.has(teacher.id)) continue;

    const allRegularToday = todaySlots.filter((s) => s.teacherId === teacher.id);
    const activeRegularToday = activeTodaySlots.filter((s) => s.teacherId === teacher.id);
    const activeProxyList = activeProxiesToday.filter(
      (p) => p.substituteTeacherId === teacher.id
    );

    const assignedClassesToday = allRegularToday.length + activeProxyList.length;
    const remainingClassesToday = activeRegularToday.length + activeProxyList.length;
    const hadCancelledClassToday = allRegularToday.length > activeRegularToday.length;

    const teacherPeriodSet = new Set<number>([
      ...activeRegularToday.map((s) => s.periodNumber),
      ...activeProxyList.map((p) => p.periodNumber),
    ]);
    const wouldCauseThreeConsecutive = checkThreeConsecutive(
      teacherPeriodSet,
      periodNumber
    );

    const hasOffClassToday = remainingClassesToday < periodsToday || hadCancelledClassToday;

    const isSubjectMatch =
      teacher.appointmentSubject.toLowerCase() === subject.toLowerCase() ||
      teacher.preferredSubjects.some((ps) => ps.toLowerCase() === subject.toLowerCase());
    const subjStream = SUBJECT_STREAM_MAP[subject];
    const isStreamMatch = subjStream ? teacher.stream === subjStream : false;
    const isGroupMatch = doesClassMatchGroup(classLabel, teacher.classGroup);

    // Priority ranking:
    // 1. Avoid 3 consecutive periods (-4500 penalty)
    // 2. Lowest actual remaining workload today (-650 per remaining class)
    // 3. Had a class cancelled/off today (+140) & free/off slot available (+220)
    // 4. Subject match (+180) > Stream match (+90) > Class group match (+40)
    let score = 10000 - remainingClassesToday * 650;
    if (wouldCauseThreeConsecutive) score -= 4500;
    if (hasOffClassToday) score += 220;
    if (hadCancelledClassToday) score += 140;
    if (isSubjectMatch) score += 180;
    else if (isStreamMatch) score += 90;
    if (isGroupMatch) score += 40;
    if (teacher.role === 'AT' || teacher.role === 'PARA TEACHER') {
      score += 15;
    }

    const parts: string[] = [
      `${remainingClassesToday} active ${remainingClassesToday === 1 ? 'class' : 'classes'} today`,
    ];
    if (hadCancelledClassToday) {
      parts.push('Off/cancelled class freed');
    } else if (hasOffClassToday) {
      parts.push('Free slot available');
    }
    if (wouldCauseThreeConsecutive) {
      parts.push('Warning: 3rd consecutive period');
    }
    if (isSubjectMatch) {
      parts.push(`Subject match (${subject})`);
    } else if (isStreamMatch) {
      parts.push(`${teacher.stream} stream`);
    }
    if (teacher.role === 'HT' || teacher.role === 'TIC') {
      parts.push(`${teacher.role} available`);
    }

    candidates.push({
      teacher,
      score,
      assignedClassesToday,
      remainingClassesToday,
      hasOffClassToday,
      wouldCauseThreeConsecutive,
      isSubjectMatch,
      isStreamMatch,
      reasonSummary: parts.join(' · '),
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates;
}
