export type DayOfWeek =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday';

export type SchoolType = 'Primary' | 'Upper Primary' | 'Secondary' | 'Higher';

export type TeacherStream = 'Arts' | 'Science' | 'Commerce';

export type TeacherRole =
  | 'HT'
  | 'AT'
  | 'TIC'
  | 'PARA TEACHER'
  | 'PART TIMER';

export type AppointmentType =
  | 'HT / TIC (Head / In-Charge)'
  | 'Primary (Classes PP–IV/V)'
  | 'AT - Normal Section (V–VIII)'
  | 'AT - Secondary Hons/PG (IX–X)'
  | 'AT - Higher Secondary PG (XI–XII)'
  | 'Para Teacher'
  | 'Part-Timer';

export type ClassGroup =
  | 'All Classes'
  | 'Primary (Classes PP–V)'
  | 'Classes V–VII'
  | 'Classes V–VIII'
  | 'Classes IX–X'
  | 'Classes XI–XII'
  | 'Classes V–X'
  | 'Classes V–XII';

export type PartTimerMode = 'all_days_fixed' | 'all_days_flexible' | 'specific_days';

export type HeadRole = 'HT' | 'TIC';

export interface PeriodSlotTiming {
  periodNumber: number;
  startTime: string; // e.g. "11:00"
  endTime: string;   // e.g. "11:40"
}

export interface SchoolProfile {
  id: number;
  schoolName: string;
  schoolType: SchoolType;
  headRole: HeadRole;
  headName: string;
  totalClasses: number;
  startClassNumber: number; // 0 for PP, 1 for Class I, 5 for Class V
  sectionsPerClass: number;
  totalTeachers: number;
  dayPeriods: Record<DayOfWeek, number>;
  periodDurationMin: number;
  startTime: string; // "11:00"
  tiffinAfterPeriod: number; // e.g., 4
  tiffinDurationMin: number; // e.g., 30
  periodTimings: PeriodSlotTiming[];
  whatsappGroupName: string;
  whatsappGroupLink: string;
  whatsappAutoSendEnabled: boolean;
  whatsappPrivacyApproved: boolean;
  morningReminderEnabled: boolean;
  morningReminderTime: string; // e.g. "09:00"
  optionalGmailId: string; // optional note; local JSON backup is always available offline
  updatedAt: string;
}

export interface AppSession {
  id: number;
  schoolCode: string;
  adminName: string;
  isLoggedIn: boolean;
  setupCompleted: boolean;
  lastLoginAt: string;
}

export interface Teacher {
  id: string;
  name: string;
  colorHex: string;
  stream: TeacherStream;
  role: TeacherRole;
  appointment: AppointmentType;
  classGroup: ClassGroup;
  appointmentSubject: string;
  preferredSubjects: string[]; // Up to 3 subjects when School Type is Primary
  takesRegularClasses: boolean;
  regularDays: DayOfWeek[];
  partTimerMode: PartTimerMode;
  partTimerDays: DayOfWeek[];
  partTimerFixedClasses: string[];
  assignedClass: string;
  assignedSection: string;
  whatsappMobile: string;
  createdAt: string;
}

export interface ClassSubjectConfig {
  classLabel: string; // e.g. "Class PP", "Class V", "Class XI"
  subjects: string[];
  updatedAt: string;
}

export interface RoutineSlot {
  id: string;
  day: DayOfWeek;
  periodNumber: number;
  classLabel: string;
  section: string;
  subject: string;
  teacherId: string;
  isManual: boolean;
  isLocked: boolean;
  parallelGroupIndex: number; // 0 for primary slot, 1+ for parallel XI-XII subjects
  updatedAt: string;
}

export interface RoutineSettings {
  id: number;
  allowSportsVX: boolean;
  allowComputerVX: boolean;
  allowDrawingVX: boolean;
  lastGeneratedAt: string;
  warnings: string[];
}

export interface DailyAbsence {
  id: string;
  dateIso: string; // YYYY-MM-DD
  teacherId: string;
  markedAt: string;
}

export interface DailyProxy {
  id: string;
  dateIso: string; // YYYY-MM-DD
  dayName: DayOfWeek;
  periodNumber: number;
  classLabel: string;
  section: string;
  absentTeacherId: string;
  subject: string;
  substituteTeacherId: string;
  assignedAt: string;
  whatsappNotified: boolean;
}

export interface DailyOverrideState {
  dateIso: string;
  offClasses: string[]; // e.g. ["Class V-A", "Class VIII-B"]
  closesAfterTiffin: boolean;
}

export type DrawerPage =
  | 'dashboard'
  | 'teachers'
  | 'classes'
  | 'subjects'
  | 'auto-routine'
  | 'manual-routine'
  | 'edit-routine'
  | 'print-save'
  | 'school-profile';

export interface SubstituteCandidate {
  teacher: Teacher;
  score: number;
  assignedClassesToday: number;
  remainingClassesToday: number;
  hasOffClassToday: boolean;
  wouldCauseThreeConsecutive: boolean;
  isSubjectMatch: boolean;
  isStreamMatch: boolean;
  reasonSummary: string;
}

export interface RoutineValidationIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
  fixSuggestion?: {
    label: string;
    teacherId?: string;
    periodNumber?: number;
  };
}
