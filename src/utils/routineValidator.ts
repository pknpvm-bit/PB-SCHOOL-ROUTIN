import {
  CORE_BEFORE_TIFFIN_SUBJECTS,
  SUBJECT_STREAM_MAP,
  doesClassMatchGroup,
  isClassXIToXII,
} from '../constants/schoolConstants';
import type {
  DayOfWeek,
  RoutineSlot,
  RoutineValidationIssue,
  SchoolProfile,
  Teacher,
} from '../types/school';

export function wouldCauseThreeConsecutivePeriods(
  teacherId: string,
  day: DayOfWeek,
  periodNumber: number,
  slots: RoutineSlot[]
): boolean {
  const periods = new Set(
    slots
      .filter((s) => s.day === day && s.teacherId === teacherId)
      .map((s) => s.periodNumber)
  );
  periods.add(periodNumber);
  return (
    (periods.has(periodNumber - 2) && periods.has(periodNumber - 1)) ||
    (periods.has(periodNumber - 1) && periods.has(periodNumber + 1)) ||
    (periods.has(periodNumber + 1) && periods.has(periodNumber + 2))
  );
}

export function validateManualSlotChange(params: {
  day: DayOfWeek;
  periodNumber: number;
  classLabel: string;
  section: string;
  subject: string;
  teacherId: string;
  parallelGroupIndex?: number;
  existingSlots: RoutineSlot[];
  teachers: Teacher[];
  profile: SchoolProfile;
}): RoutineValidationIssue[] {
  const {
    day,
    periodNumber,
    classLabel,
    section,
    subject,
    teacherId,
    parallelGroupIndex = 0,
    existingSlots,
    teachers,
    profile,
  } = params;

  const issues: RoutineValidationIssue[] = [];
  if (!subject || !teacherId) return issues;

  const teacher = teachers.find((t) => t.id === teacherId);
  if (!teacher) {
    issues.push({
      severity: 'error',
      code: 'TEACHER_NOT_FOUND',
      message: 'Selected teacher does not exist in local teacher records.',
    });
    return issues;
  }

  const otherSlots = existingSlots.filter(
    (s) =>
      !(
        s.day === day &&
        s.periodNumber === periodNumber &&
        s.classLabel === classLabel &&
        s.section === section &&
        (s.parallelGroupIndex ?? 0) === parallelGroupIndex
      )
  );

  // Helper to suggest a free compliant teacher for one-tap fix
  const findFreeFixTeacher = (): Teacher | undefined => {
    const busyIds = new Set(
      otherSlots
        .filter((s) => s.day === day && s.periodNumber === periodNumber)
        .map((s) => s.teacherId)
    );
    return teachers.find(
      (cand) =>
        cand.id !== teacherId &&
        !busyIds.has(cand.id) &&
        !wouldCauseThreeConsecutivePeriods(cand.id, day, periodNumber, otherSlots) &&
        (cand.appointmentSubject.toLowerCase() === subject.toLowerCase() ||
          cand.preferredSubjects.some((ps) => ps.toLowerCase() === subject.toLowerCase()) ||
          cand.stream === SUBJECT_STREAM_MAP[subject])
    ) ?? teachers.find(
      (cand) =>
        cand.id !== teacherId &&
        !busyIds.has(cand.id) &&
        !wouldCauseThreeConsecutivePeriods(cand.id, day, periodNumber, otherSlots)
    );
  };

  // 1. Teacher double-booked at same day + period
  const doubleBooked = otherSlots.find(
    (s) => s.day === day && s.periodNumber === periodNumber && s.teacherId === teacherId
  );
  if (doubleBooked) {
    const fixT = findFreeFixTeacher();
    issues.push({
      severity: 'error',
      code: 'TEACHER_DOUBLE_BOOKED',
      message: `Conflict: ${teacher.name} is already assigned to ${doubleBooked.classLabel}-${doubleBooked.section} (${doubleBooked.subject}) on ${day} Period ${periodNumber}.`,
      fixSuggestion: fixT
        ? { label: `Assign ${fixT.name} instead`, teacherId: fixT.id }
        : undefined,
    });
  }

  // 2. Class XI-XII parallel check: same subject cannot appear twice in same slot
  if (isClassXIToXII(classLabel)) {
    const dupParallelSubject = otherSlots.find(
      (s) =>
        s.day === day &&
        s.periodNumber === periodNumber &&
        s.classLabel === classLabel &&
        s.section === section &&
        s.subject === subject
    );
    if (dupParallelSubject) {
      issues.push({
        severity: 'error',
        code: 'DUPLICATE_PARALLEL_SUBJECT',
        message: `${subject} is already scheduled in ${classLabel}-${section} on ${day} Period ${periodNumber}. Choose a different parallel subject.`,
      });
    }
  }

  // 3. No 3 consecutive periods for any teacher on any day
  if (wouldCauseThreeConsecutivePeriods(teacherId, day, periodNumber, otherSlots)) {
    const fixT = findFreeFixTeacher();
    issues.push({
      severity: 'error',
      code: 'THREE_CONSECUTIVE_PERIODS',
      message: `Fatigue Rule Violation: Assigning Period ${periodNumber} on ${day} gives ${teacher.name} 3 consecutive periods in a row.`,
      fixSuggestion: fixT
        ? { label: `Switch to ${fixT.name}`, teacherId: fixT.id }
        : undefined,
    });
  }

  // 4. Two different teachers cannot teach the same subject in the same class on the SAME day
  const sameSubjectSameDay = otherSlots.find(
    (s) =>
      s.day === day &&
      s.classLabel === classLabel &&
      s.section === section &&
      s.subject === subject &&
      s.teacherId !== teacherId
  );
  if (sameSubjectSameDay) {
    const otherTeacher = teachers.find((t) => t.id === sameSubjectSameDay.teacherId);
    issues.push({
      severity: 'error',
      code: 'TWO_TEACHERS_SAME_SUBJECT_SAME_DAY',
      message: `Rule Violation: ${subject} in ${classLabel}-${section} on ${day} is already taught by ${otherTeacher?.name ?? 'another teacher'} in Period ${sameSubjectSameDay.periodNumber}. Two different teachers cannot teach the same subject in the same class on the same day.`,
      fixSuggestion: otherTeacher
        ? { label: `Use ${otherTeacher.name}`, teacherId: otherTeacher.id }
        : undefined,
    });
  }

  // 5. A teacher must NOT teach two different subjects in the same class/section
  const diffSubjSameClass = otherSlots.find(
    (s) =>
      s.classLabel === classLabel &&
      s.section === section &&
      s.teacherId === teacherId &&
      s.subject !== subject
  );
  if (diffSubjSameClass) {
    const fixT = findFreeFixTeacher();
    issues.push({
      severity: 'error',
      code: 'TWO_SUBJECTS_SAME_TEACHER_IN_CLASS',
      message: `Rule Violation: ${teacher.name} already teaches ${diffSubjSameClass.subject} in ${classLabel}-${section}. One teacher cannot teach two different subjects in the same class/section.`,
      fixSuggestion: fixT
        ? { label: `Assign ${fixT.name}`, teacherId: fixT.id }
        : undefined,
    });
  }

  // 6. Role / Attendance availability checks
  if ((teacher.role === 'HT' || teacher.role === 'TIC') && !teacher.takesRegularClasses) {
    issues.push({
      severity: 'warning',
      code: 'HEAD_REGULAR_OPT_OUT',
      message: `Note: ${teacher.name} (${teacher.role}) is set to substitute-only and not opted into regular classes.`,
    });
  } else if (
    (teacher.role === 'HT' || teacher.role === 'TIC') &&
    teacher.takesRegularClasses &&
    !teacher.regularDays.includes(day)
  ) {
    issues.push({
      severity: 'error',
      code: 'HEAD_UNAVAILABLE_DAY',
      message: `Schedule Violation: ${teacher.name} (${teacher.role}) is only available for regular classes on ${teacher.regularDays.join(', ') || 'selected days'}.`,
    });
  }

  if (
    teacher.role === 'PART TIMER' &&
    teacher.partTimerMode === 'specific_days' &&
    !teacher.partTimerDays.includes(day)
  ) {
    issues.push({
      severity: 'error',
      code: 'PART_TIMER_OFF_DAY',
      message: `Schedule Violation: Part-Timer ${teacher.name} does not attend school on ${day}.`,
    });
  }

  // 7. Core subject before Tiffin check
  if (
    CORE_BEFORE_TIFFIN_SUBJECTS.has(subject) &&
    profile.tiffinAfterPeriod > 0 &&
    periodNumber > profile.tiffinAfterPeriod
  ) {
    issues.push({
      severity: 'warning',
      code: 'CORE_AFTER_TIFFIN',
      message: `Rule Advisory: Core subject (${subject}) is scheduled after Tiffin (Period ${periodNumber}). Core subjects (Bengali, English, Mathematics) should be before Tiffin whenever possible.`,
    });
  }

  // 8. Appointment Subject / Class Group / Stream mismatch warning (skip for Primary)
  if (profile.schoolType !== 'Primary') {
    const subjectStream = SUBJECT_STREAM_MAP[subject];
    const matchesSubject =
      teacher.appointmentSubject.toLowerCase() === subject.toLowerCase();
    const matchesGroup = doesClassMatchGroup(classLabel, teacher.classGroup);
    if (!matchesSubject && subjectStream && teacher.stream !== subjectStream) {
      issues.push({
        severity: 'warning',
        code: 'STREAM_MISMATCH',
        message: `Stream Mismatch: ${teacher.name} (${teacher.stream} · ${teacher.appointmentSubject}) does not match ${subject} (${subjectStream}).`,
      });
    } else if (!matchesGroup) {
      issues.push({
        severity: 'warning',
        code: 'CLASS_GROUP_MISMATCH',
        message: `Appointment Advisory: ${teacher.name}'s appointment group is ${teacher.classGroup}, whereas target class is ${classLabel}.`,
      });
    }
  }

  return issues;
}
