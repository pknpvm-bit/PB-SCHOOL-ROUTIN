import { Capacitor } from '@capacitor/core';
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import {
  WB_INDIAN_SUBJECTS,
  createDefaultSchoolProfile,
  generateClassLabels,
  getDefaultSubjectsForClass,
} from '../constants/schoolConstants';
import type {
  AppSession,
  ClassSubjectConfig,
  DailyAbsence,
  DailyOverrideState,
  DailyProxy,
  DayOfWeek,
  RoutineSettings,
  RoutineSlot,
  SchoolProfile,
  SchoolType,
  Teacher,
} from '../types/school';

const IDB_NAME = 'pb_school_routine_sqlite_store';
const IDB_STORE = 'databases';
const IDB_KEY = 'pb_school_routine.sqlite';

let sqlModulePromise: Promise<SqlJsStatic> | null = null;
let dbInstance: Database | null = null;
let initPromise: Promise<Database> | null = null;

function openIndexedDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadSavedSqliteBytes(): Promise<Uint8Array | null> {
  try {
    const idb = await openIndexedDB();
    return await new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        const val = req.result;
        if (val instanceof Uint8Array) {
          resolve(val);
        } else if (val instanceof ArrayBuffer) {
          resolve(new Uint8Array(val));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function persistSqliteBytes(bytes: Uint8Array): Promise<void> {
  try {
    const idb = await openIndexedDB();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(bytes, IDB_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error('Failed to persist SQLite binary to IndexedDB:', err);
  }
}

async function getSqlModule(): Promise<SqlJsStatic> {
  if (!sqlModulePromise) {
    sqlModulePromise = initSqlJs({
      locateFile: () => '/sql-wasm.wasm',
    });
  }
  return sqlModulePromise;
}

function ensureColumn(db: Database, table: string, column: string, definition: string): void {
  const info = db.exec(`PRAGMA table_info(${table})`);
  const cols = (info[0]?.values ?? []).map((row) => String(row[1]));
  if (!cols.includes(column)) {
    db.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function createSchema(db: Database): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS app_session (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      school_code TEXT NOT NULL DEFAULT 'PBSCHOOL',
      admin_name TEXT NOT NULL DEFAULT 'School Admin',
      is_logged_in INTEGER NOT NULL DEFAULT 0,
      setup_completed INTEGER NOT NULL DEFAULT 0,
      last_login_at TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS school_profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      school_name TEXT NOT NULL,
      school_type TEXT NOT NULL DEFAULT 'Higher',
      head_role TEXT NOT NULL,
      head_name TEXT NOT NULL,
      total_classes INTEGER NOT NULL,
      start_class_number INTEGER NOT NULL DEFAULT 5,
      sections_per_class INTEGER NOT NULL,
      total_teachers INTEGER NOT NULL,
      day_periods_json TEXT NOT NULL,
      period_duration_min INTEGER NOT NULL,
      start_time TEXT NOT NULL,
      tiffin_after_period INTEGER NOT NULL,
      tiffin_duration_min INTEGER NOT NULL,
      period_timings_json TEXT NOT NULL,
      whatsapp_group_name TEXT NOT NULL DEFAULT '',
      whatsapp_group_link TEXT NOT NULL DEFAULT '',
      whatsapp_auto_send_enabled INTEGER NOT NULL DEFAULT 0,
      whatsapp_privacy_approved INTEGER NOT NULL DEFAULT 0,
      morning_reminder_enabled INTEGER NOT NULL DEFAULT 0,
      morning_reminder_time TEXT NOT NULL DEFAULT '09:00',
      optional_gmail_id TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teachers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      color_hex TEXT NOT NULL,
      stream TEXT NOT NULL,
      role TEXT NOT NULL,
      appointment TEXT NOT NULL,
      class_group TEXT NOT NULL,
      appointment_subject TEXT NOT NULL,
      preferred_subjects_json TEXT NOT NULL DEFAULT '[]',
      takes_regular_classes INTEGER NOT NULL DEFAULT 1,
      regular_days_json TEXT NOT NULL,
      part_timer_mode TEXT NOT NULL DEFAULT 'all_days_flexible',
      part_timer_days_json TEXT NOT NULL,
      part_timer_fixed_classes_json TEXT NOT NULL,
      assigned_class TEXT NOT NULL DEFAULT '',
      assigned_section TEXT NOT NULL DEFAULT '',
      whatsapp_mobile TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS class_subjects (
      class_label TEXT PRIMARY KEY,
      subjects_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS custom_subjects (
      name TEXT PRIMARY KEY,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS routine_slots (
      id TEXT PRIMARY KEY,
      day TEXT NOT NULL,
      period_number INTEGER NOT NULL,
      class_label TEXT NOT NULL,
      section TEXT NOT NULL,
      subject TEXT NOT NULL,
      teacher_id TEXT NOT NULL,
      is_manual INTEGER NOT NULL DEFAULT 0,
      is_locked INTEGER NOT NULL DEFAULT 0,
      parallel_group_index INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS routine_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      allow_sports_v_x INTEGER NOT NULL DEFAULT 1,
      allow_computer_v_x INTEGER NOT NULL DEFAULT 1,
      allow_drawing_v_x INTEGER NOT NULL DEFAULT 1,
      last_generated_at TEXT NOT NULL DEFAULT '',
      warnings_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS daily_absences (
      id TEXT PRIMARY KEY,
      date_iso TEXT NOT NULL,
      teacher_id TEXT NOT NULL,
      marked_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_proxies (
      id TEXT PRIMARY KEY,
      date_iso TEXT NOT NULL,
      day_name TEXT NOT NULL,
      period_number INTEGER NOT NULL,
      class_label TEXT NOT NULL,
      section TEXT NOT NULL,
      absent_teacher_id TEXT NOT NULL,
      subject TEXT NOT NULL,
      substitute_teacher_id TEXT NOT NULL,
      assigned_at TEXT NOT NULL,
      whatsapp_notified INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS daily_overrides (
      date_iso TEXT PRIMARY KEY,
      off_classes_json TEXT NOT NULL DEFAULT '[]',
      closes_after_tiffin INTEGER NOT NULL DEFAULT 0
    );
  `);

  // Safe migrations for existing persisted SQLite files
  ensureColumn(db, 'school_profile', 'school_type', "TEXT NOT NULL DEFAULT 'Higher'");
  ensureColumn(db, 'school_profile', 'morning_reminder_enabled', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'school_profile', 'morning_reminder_time', "TEXT NOT NULL DEFAULT '09:00'");
  ensureColumn(db, 'school_profile', 'optional_gmail_id', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'teachers', 'preferred_subjects_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn(db, 'routine_slots', 'is_locked', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'routine_slots', 'parallel_group_index', 'INTEGER NOT NULL DEFAULT 0');

  const sessionCheck = db.exec('SELECT COUNT(*) FROM app_session WHERE id = 1');
  const sessionCount = Number(sessionCheck[0]?.values[0]?.[0] ?? 0);
  if (sessionCount === 0) {
    db.run(
      `INSERT INTO app_session (id, school_code, admin_name, is_logged_in, setup_completed, last_login_at)
       VALUES (1, 'PBSCHOOL', 'School Admin', 0, 0, '')`
    );
  }

  const settingsCheck = db.exec('SELECT COUNT(*) FROM routine_settings WHERE id = 1');
  const settingsCount = Number(settingsCheck[0]?.values[0]?.[0] ?? 0);
  if (settingsCount === 0) {
    db.run(
      `INSERT INTO routine_settings (id, allow_sports_v_x, allow_computer_v_x, allow_drawing_v_x, last_generated_at, warnings_json)
       VALUES (1, 1, 1, 1, '', '[]')`
    );
  }
}

export async function initDatabase(): Promise<Database> {
  if (dbInstance) return dbInstance;
  if (!initPromise) {
    initPromise = (async () => {
      const _platform = Capacitor.getPlatform();
      void _platform;

      const SQL = await getSqlModule();
      const savedBytes = await loadSavedSqliteBytes();
      const db = savedBytes ? new SQL.Database(savedBytes) : new SQL.Database();
      createSchema(db);
      await persistSqliteBytes(db.export());
      dbInstance = db;
      return db;
    })();
  }
  return initPromise;
}

async function saveDb(): Promise<void> {
  if (!dbInstance) return;
  const bytes = dbInstance.export();
  await persistSqliteBytes(bytes);
}

function queryAll<T extends Record<string, unknown>>(
  db: Database,
  sql: string,
  params: (string | number | null)[] = []
): T[] {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as T);
  }
  stmt.free();
  return rows;
}

export async function getSession(): Promise<AppSession> {
  const db = await initDatabase();
  const rows = queryAll<Record<string, unknown>>(db, 'SELECT * FROM app_session WHERE id = 1');
  const r = rows[0];
  return {
    id: 1,
    schoolCode: String(r?.school_code ?? 'PBSCHOOL'),
    adminName: String(r?.admin_name ?? 'School Admin'),
    isLoggedIn: Number(r?.is_logged_in ?? 0) === 1,
    setupCompleted: Number(r?.setup_completed ?? 0) === 1,
    lastLoginAt: String(r?.last_login_at ?? ''),
  };
}

export async function loginSchoolUser(schoolCode: string, adminName: string): Promise<AppSession> {
  const db = await initDatabase();
  const now = new Date().toISOString();
  db.run(
    `UPDATE app_session SET school_code = ?, admin_name = ?, is_logged_in = 1, last_login_at = ? WHERE id = 1`,
    [schoolCode.trim() || 'PBSCHOOL', adminName.trim() || 'School Admin', now]
  );
  await saveDb();
  return getSession();
}

export async function logoutSchoolUser(): Promise<AppSession> {
  const db = await initDatabase();
  db.run(`UPDATE app_session SET is_logged_in = 0 WHERE id = 1`);
  await saveDb();
  return getSession();
}

export async function getSchoolProfile(): Promise<SchoolProfile | null> {
  const db = await initDatabase();
  const rows = queryAll<Record<string, unknown>>(db, 'SELECT * FROM school_profile WHERE id = 1');
  if (rows.length === 0) return null;
  const r = rows[0];
  return {
    id: 1,
    schoolName: String(r.school_name),
    schoolType: (String(r.school_type ?? 'Higher') as SchoolType),
    headRole: (String(r.head_role) === 'TIC' ? 'TIC' : 'HT') as 'HT' | 'TIC',
    headName: String(r.head_name),
    totalClasses: Number(r.total_classes),
    startClassNumber: Number(r.start_class_number ?? 5),
    sectionsPerClass: Number(r.sections_per_class),
    totalTeachers: Number(r.total_teachers),
    dayPeriods: JSON.parse(String(r.day_periods_json)) as Record<DayOfWeek, number>,
    periodDurationMin: Number(r.period_duration_min),
    startTime: String(r.start_time),
    tiffinAfterPeriod: Number(r.tiffin_after_period),
    tiffinDurationMin: Number(r.tiffin_duration_min),
    periodTimings: JSON.parse(String(r.period_timings_json)),
    whatsappGroupName: String(r.whatsapp_group_name ?? ''),
    whatsappGroupLink: String(r.whatsapp_group_link ?? ''),
    whatsappAutoSendEnabled: Number(r.whatsapp_auto_send_enabled ?? 0) === 1,
    whatsappPrivacyApproved: Number(r.whatsapp_privacy_approved ?? 0) === 1,
    morningReminderEnabled: Number(r.morning_reminder_enabled ?? 0) === 1,
    morningReminderTime: String(r.morning_reminder_time ?? '09:00'),
    optionalGmailId: String(r.optional_gmail_id ?? ''),
    updatedAt: String(r.updated_at),
  };
}

export async function saveSchoolProfile(profile: SchoolProfile): Promise<SchoolProfile> {
  const db = await initDatabase();
  const now = new Date().toISOString();
  const existing = await getSchoolProfile();

  if (!existing) {
    db.run(
      `INSERT INTO school_profile (
        id, school_name, school_type, head_role, head_name, total_classes, start_class_number,
        sections_per_class, total_teachers, day_periods_json, period_duration_min,
        start_time, tiffin_after_period, tiffin_duration_min, period_timings_json,
        whatsapp_group_name, whatsapp_group_link, whatsapp_auto_send_enabled,
        whatsapp_privacy_approved, morning_reminder_enabled, morning_reminder_time,
        optional_gmail_id, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        profile.schoolName,
        profile.schoolType,
        profile.headRole,
        profile.headName,
        profile.totalClasses,
        profile.startClassNumber,
        profile.sectionsPerClass,
        profile.totalTeachers,
        JSON.stringify(profile.dayPeriods),
        profile.periodDurationMin,
        profile.startTime,
        profile.tiffinAfterPeriod,
        profile.tiffinDurationMin,
        JSON.stringify(profile.periodTimings),
        profile.whatsappGroupName,
        profile.whatsappGroupLink,
        profile.whatsappAutoSendEnabled ? 1 : 0,
        profile.whatsappPrivacyApproved ? 1 : 0,
        profile.morningReminderEnabled ? 1 : 0,
        profile.morningReminderTime,
        profile.optionalGmailId,
        now,
      ]
    );
  } else {
    db.run(
      `UPDATE school_profile SET
        school_name = ?, school_type = ?, head_role = ?, head_name = ?, total_classes = ?,
        start_class_number = ?, sections_per_class = ?, total_teachers = ?,
        day_periods_json = ?, period_duration_min = ?, start_time = ?,
        tiffin_after_period = ?, tiffin_duration_min = ?, period_timings_json = ?,
        whatsapp_group_name = ?, whatsapp_group_link = ?, whatsapp_auto_send_enabled = ?,
        whatsapp_privacy_approved = ?, morning_reminder_enabled = ?, morning_reminder_time = ?,
        optional_gmail_id = ?, updated_at = ?
       WHERE id = 1`,
      [
        profile.schoolName,
        profile.schoolType,
        profile.headRole,
        profile.headName,
        profile.totalClasses,
        profile.startClassNumber,
        profile.sectionsPerClass,
        profile.totalTeachers,
        JSON.stringify(profile.dayPeriods),
        profile.periodDurationMin,
        profile.startTime,
        profile.tiffinAfterPeriod,
        profile.tiffinDurationMin,
        JSON.stringify(profile.periodTimings),
        profile.whatsappGroupName,
        profile.whatsappGroupLink,
        profile.whatsappAutoSendEnabled ? 1 : 0,
        profile.whatsappPrivacyApproved ? 1 : 0,
        profile.morningReminderEnabled ? 1 : 0,
        profile.morningReminderTime,
        profile.optionalGmailId,
        now,
      ]
    );
  }

  db.run(`UPDATE app_session SET setup_completed = 1 WHERE id = 1`);

  const classLabels = generateClassLabels(profile.totalClasses, profile.startClassNumber);
  for (const label of classLabels) {
    const check = queryAll<{ cnt: number }>(
      db,
      'SELECT COUNT(*) as cnt FROM class_subjects WHERE class_label = ?',
      [label]
    );
    if (Number(check[0]?.cnt ?? 0) === 0) {
      db.run(
        `INSERT INTO class_subjects (class_label, subjects_json, updated_at) VALUES (?, ?, ?)`,
        [label, JSON.stringify(getDefaultSubjectsForClass(label)), now]
      );
    }
  }

  await saveDb();
  return (await getSchoolProfile()) ?? createDefaultSchoolProfile();
}

export async function getCustomSubjects(): Promise<string[]> {
  const db = await initDatabase();
  const rows = queryAll<Record<string, unknown>>(
    db,
    'SELECT name FROM custom_subjects ORDER BY created_at ASC'
  );
  return rows.map((r) => String(r.name));
}

export async function registerCustomSubject(name: string): Promise<string[]> {
  const trimmed = name.trim();
  if (!trimmed) return getCustomSubjects();
  const db = await initDatabase();
  const isStandard = WB_INDIAN_SUBJECTS.some(
    (s) => s.toLowerCase() === trimmed.toLowerCase()
  );
  if (!isStandard) {
    db.run(
      `INSERT OR IGNORE INTO custom_subjects (name, created_at) VALUES (?, ?)`,
      [trimmed, new Date().toISOString()]
    );
    await saveDb();
  }
  return getCustomSubjects();
}

export async function getTeachers(): Promise<Teacher[]> {
  const db = await initDatabase();
  const rows = queryAll<Record<string, unknown>>(
    db,
    'SELECT * FROM teachers ORDER BY created_at ASC'
  );
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    colorHex: String(r.color_hex),
    stream: String(r.stream) as Teacher['stream'],
    role: String(r.role) as Teacher['role'],
    appointment: String(r.appointment) as Teacher['appointment'],
    classGroup: String(r.class_group) as Teacher['classGroup'],
    appointmentSubject: String(r.appointment_subject),
    preferredSubjects: JSON.parse(String(r.preferred_subjects_json ?? '[]')) as string[],
    takesRegularClasses: Number(r.takes_regular_classes) === 1,
    regularDays: JSON.parse(String(r.regular_days_json)) as DayOfWeek[],
    partTimerMode: String(r.part_timer_mode) as Teacher['partTimerMode'],
    partTimerDays: JSON.parse(String(r.part_timer_days_json)) as DayOfWeek[],
    partTimerFixedClasses: JSON.parse(String(r.part_timer_fixed_classes_json)) as string[],
    assignedClass: String(r.assigned_class ?? ''),
    assignedSection: String(r.assigned_section ?? ''),
    whatsappMobile: String(r.whatsapp_mobile ?? ''),
    createdAt: String(r.created_at),
  }));
}

export async function upsertTeacher(teacher: Teacher): Promise<Teacher[]> {
  const db = await initDatabase();
  if (teacher.appointmentSubject) {
    await registerCustomSubject(teacher.appointmentSubject);
  }
  for (const ps of teacher.preferredSubjects) {
    await registerCustomSubject(ps);
  }

  const existing = queryAll<{ cnt: number }>(
    db,
    'SELECT COUNT(*) as cnt FROM teachers WHERE id = ?',
    [teacher.id]
  );
  if (Number(existing[0]?.cnt ?? 0) === 0) {
    db.run(
      `INSERT INTO teachers (
        id, name, color_hex, stream, role, appointment, class_group,
        appointment_subject, preferred_subjects_json, takes_regular_classes, regular_days_json,
        part_timer_mode, part_timer_days_json, part_timer_fixed_classes_json,
        assigned_class, assigned_section, whatsapp_mobile, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        teacher.id,
        teacher.name,
        teacher.colorHex,
        teacher.stream,
        teacher.role,
        teacher.appointment,
        teacher.classGroup,
        teacher.appointmentSubject,
        JSON.stringify(teacher.preferredSubjects),
        teacher.takesRegularClasses ? 1 : 0,
        JSON.stringify(teacher.regularDays),
        teacher.partTimerMode,
        JSON.stringify(teacher.partTimerDays),
        JSON.stringify(teacher.partTimerFixedClasses),
        teacher.assignedClass,
        teacher.assignedSection,
        teacher.whatsappMobile,
        teacher.createdAt,
      ]
    );
  } else {
    db.run(
      `UPDATE teachers SET
        name = ?, color_hex = ?, stream = ?, role = ?, appointment = ?,
        class_group = ?, appointment_subject = ?, preferred_subjects_json = ?,
        takes_regular_classes = ?, regular_days_json = ?, part_timer_mode = ?,
        part_timer_days_json = ?, part_timer_fixed_classes_json = ?,
        assigned_class = ?, assigned_section = ?, whatsapp_mobile = ?
       WHERE id = ?`,
      [
        teacher.name,
        teacher.colorHex,
        teacher.stream,
        teacher.role,
        teacher.appointment,
        teacher.classGroup,
        teacher.appointmentSubject,
        JSON.stringify(teacher.preferredSubjects),
        teacher.takesRegularClasses ? 1 : 0,
        JSON.stringify(teacher.regularDays),
        teacher.partTimerMode,
        JSON.stringify(teacher.partTimerDays),
        JSON.stringify(teacher.partTimerFixedClasses),
        teacher.assignedClass,
        teacher.assignedSection,
        teacher.whatsappMobile,
        teacher.id,
      ]
    );
  }
  await saveDb();
  return getTeachers();
}

export async function deleteTeacherById(teacherId: string): Promise<Teacher[]> {
  const db = await initDatabase();
  db.run('DELETE FROM teachers WHERE id = ?', [teacherId]);
  db.run('DELETE FROM routine_slots WHERE teacher_id = ?', [teacherId]);
  db.run('DELETE FROM daily_absences WHERE teacher_id = ?', [teacherId]);
  await saveDb();
  return getTeachers();
}

export async function getClassSubjects(classLabels: string[]): Promise<ClassSubjectConfig[]> {
  const db = await initDatabase();
  const rows = queryAll<Record<string, unknown>>(db, 'SELECT * FROM class_subjects');
  const map = new Map<string, ClassSubjectConfig>();
  for (const r of rows) {
    map.set(String(r.class_label), {
      classLabel: String(r.class_label),
      subjects: JSON.parse(String(r.subjects_json)) as string[],
      updatedAt: String(r.updated_at),
    });
  }

  const now = new Date().toISOString();
  let mutated = false;
  for (const label of classLabels) {
    if (!map.has(label)) {
      const defaults = getDefaultSubjectsForClass(label);
      db.run(
        'INSERT INTO class_subjects (class_label, subjects_json, updated_at) VALUES (?, ?, ?)',
        [label, JSON.stringify(defaults), now]
      );
      map.set(label, { classLabel: label, subjects: defaults, updatedAt: now });
      mutated = true;
    }
  }
  if (mutated) await saveDb();

  return classLabels.map((label) => map.get(label)!);
}

export async function saveClassSubjects(
  classLabel: string,
  subjects: string[]
): Promise<void> {
  const db = await initDatabase();
  const now = new Date().toISOString();
  for (const s of subjects) {
    await registerCustomSubject(s);
  }
  const exists = queryAll<{ cnt: number }>(
    db,
    'SELECT COUNT(*) as cnt FROM class_subjects WHERE class_label = ?',
    [classLabel]
  );
  if (Number(exists[0]?.cnt ?? 0) === 0) {
    db.run(
      'INSERT INTO class_subjects (class_label, subjects_json, updated_at) VALUES (?, ?, ?)',
      [classLabel, JSON.stringify(subjects), now]
    );
  } else {
    db.run(
      'UPDATE class_subjects SET subjects_json = ?, updated_at = ? WHERE class_label = ?',
      [JSON.stringify(subjects), now, classLabel]
    );
  }
  await saveDb();
}

export async function getRoutineSlots(): Promise<RoutineSlot[]> {
  const db = await initDatabase();
  const rows = queryAll<Record<string, unknown>>(db, 'SELECT * FROM routine_slots');
  return rows.map((r) => ({
    id: String(r.id),
    day: String(r.day) as DayOfWeek,
    periodNumber: Number(r.period_number),
    classLabel: String(r.class_label),
    section: String(r.section),
    subject: String(r.subject),
    teacherId: String(r.teacher_id),
    isManual: Number(r.is_manual) === 1,
    isLocked: Number(r.is_locked ?? 0) === 1,
    parallelGroupIndex: Number(r.parallel_group_index ?? 0),
    updatedAt: String(r.updated_at),
  }));
}

export async function replaceAllRoutineSlots(slots: RoutineSlot[]): Promise<RoutineSlot[]> {
  const db = await initDatabase();
  db.run('BEGIN TRANSACTION');
  try {
    db.run('DELETE FROM routine_slots');
    for (const s of slots) {
      db.run(
        `INSERT INTO routine_slots (id, day, period_number, class_label, section, subject, teacher_id, is_manual, is_locked, parallel_group_index, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          s.id,
          s.day,
          s.periodNumber,
          s.classLabel,
          s.section,
          s.subject,
          s.teacherId,
          s.isManual ? 1 : 0,
          s.isLocked ? 1 : 0,
          s.parallelGroupIndex ?? 0,
          s.updatedAt,
        ]
      );
    }
    db.run('COMMIT');
  } catch (err) {
    db.run('ROLLBACK');
    throw err;
  }
  await saveDb();
  return getRoutineSlots();
}

export async function upsertSingleRoutineSlot(slot: RoutineSlot): Promise<RoutineSlot[]> {
  const db = await initDatabase();
  const pIdx = slot.parallelGroupIndex ?? 0;
  db.run(
    `DELETE FROM routine_slots WHERE day = ? AND period_number = ? AND class_label = ? AND section = ? AND parallel_group_index = ?`,
    [slot.day, slot.periodNumber, slot.classLabel, slot.section, pIdx]
  );
  if (slot.subject && slot.teacherId) {
    db.run(
      `INSERT INTO routine_slots (id, day, period_number, class_label, section, subject, teacher_id, is_manual, is_locked, parallel_group_index, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        slot.id,
        slot.day,
        slot.periodNumber,
        slot.classLabel,
        slot.section,
        slot.subject,
        slot.teacherId,
        slot.isManual ? 1 : 0,
        slot.isLocked ? 1 : 0,
        pIdx,
        slot.updatedAt,
      ]
    );
  }
  await saveDb();
  return getRoutineSlots();
}

export async function toggleSlotLock(slotId: string): Promise<RoutineSlot[]> {
  const db = await initDatabase();
  db.run(
    `UPDATE routine_slots SET is_locked = CASE WHEN is_locked = 1 THEN 0 ELSE 1 END, updated_at = ? WHERE id = ?`,
    [new Date().toISOString(), slotId]
  );
  await saveDb();
  return getRoutineSlots();
}

export async function deleteSingleRoutineSlot(
  day: DayOfWeek,
  periodNumber: number,
  classLabel: string,
  section: string,
  parallelGroupIndex?: number
): Promise<RoutineSlot[]> {
  const db = await initDatabase();
  if (parallelGroupIndex === undefined) {
    db.run(
      `DELETE FROM routine_slots WHERE day = ? AND period_number = ? AND class_label = ? AND section = ?`,
      [day, periodNumber, classLabel, section]
    );
  } else {
    db.run(
      `DELETE FROM routine_slots WHERE day = ? AND period_number = ? AND class_label = ? AND section = ? AND parallel_group_index = ?`,
      [day, periodNumber, classLabel, section, parallelGroupIndex]
    );
  }
  await saveDb();
  return getRoutineSlots();
}

export async function getRoutineSettings(): Promise<RoutineSettings> {
  const db = await initDatabase();
  const rows = queryAll<Record<string, unknown>>(db, 'SELECT * FROM routine_settings WHERE id = 1');
  const r = rows[0];
  return {
    id: 1,
    allowSportsVX: Number(r?.allow_sports_v_x ?? 1) === 1,
    allowComputerVX: Number(r?.allow_computer_v_x ?? 1) === 1,
    allowDrawingVX: Number(r?.allow_drawing_v_x ?? 1) === 1,
    lastGeneratedAt: String(r?.last_generated_at ?? ''),
    warnings: JSON.parse(String(r?.warnings_json ?? '[]')) as string[],
  };
}

export async function saveRoutineSettings(settings: RoutineSettings): Promise<RoutineSettings> {
  const db = await initDatabase();
  db.run(
    `UPDATE routine_settings SET
      allow_sports_v_x = ?, allow_computer_v_x = ?, allow_drawing_v_x = ?,
      last_generated_at = ?, warnings_json = ?
     WHERE id = 1`,
    [
      settings.allowSportsVX ? 1 : 0,
      settings.allowComputerVX ? 1 : 0,
      settings.allowDrawingVX ? 1 : 0,
      settings.lastGeneratedAt,
      JSON.stringify(settings.warnings),
    ]
  );
  await saveDb();
  return getRoutineSettings();
}

export async function getDailyAbsences(dateIso: string): Promise<DailyAbsence[]> {
  const db = await initDatabase();
  const rows = queryAll<Record<string, unknown>>(
    db,
    'SELECT * FROM daily_absences WHERE date_iso = ?',
    [dateIso]
  );
  return rows.map((r) => ({
    id: String(r.id),
    dateIso: String(r.date_iso),
    teacherId: String(r.teacher_id),
    markedAt: String(r.marked_at),
  }));
}

export async function clearAbsencesForOtherDates(currentDateIso: string): Promise<void> {
  const db = await initDatabase();
  db.run('DELETE FROM daily_absences WHERE date_iso <> ?', [currentDateIso]);
  db.run('DELETE FROM daily_proxies WHERE date_iso <> ?', [currentDateIso]);
  await saveDb();
}

export async function toggleTeacherAbsence(
  dateIso: string,
  teacherId: string
): Promise<{ absences: DailyAbsence[]; proxies: DailyProxy[] }> {
  const db = await initDatabase();
  const existing = queryAll<Record<string, unknown>>(
    db,
    'SELECT * FROM daily_absences WHERE date_iso = ? AND teacher_id = ?',
    [dateIso, teacherId]
  );
  if (existing.length > 0) {
    db.run('DELETE FROM daily_absences WHERE date_iso = ? AND teacher_id = ?', [
      dateIso,
      teacherId,
    ]);
    db.run('DELETE FROM daily_proxies WHERE date_iso = ? AND absent_teacher_id = ?', [
      dateIso,
      teacherId,
    ]);
  } else {
    db.run(
      'INSERT INTO daily_absences (id, date_iso, teacher_id, marked_at) VALUES (?, ?, ?, ?)',
      [
        `abs_${dateIso}_${teacherId}`,
        dateIso,
        teacherId,
        new Date().toISOString(),
      ]
    );
  }
  await saveDb();
  return {
    absences: await getDailyAbsences(dateIso),
    proxies: await getDailyProxies(dateIso),
  };
}

export async function getDailyProxies(dateIso: string): Promise<DailyProxy[]> {
  const db = await initDatabase();
  const rows = queryAll<Record<string, unknown>>(
    db,
    'SELECT * FROM daily_proxies WHERE date_iso = ?',
    [dateIso]
  );
  return rows.map((r) => ({
    id: String(r.id),
    dateIso: String(r.date_iso),
    dayName: String(r.day_name) as DayOfWeek,
    periodNumber: Number(r.period_number),
    classLabel: String(r.class_label),
    section: String(r.section),
    absentTeacherId: String(r.absent_teacher_id),
    subject: String(r.subject),
    substituteTeacherId: String(r.substitute_teacher_id),
    assignedAt: String(r.assigned_at),
    whatsappNotified: Number(r.whatsapp_notified) === 1,
  }));
}

export async function saveDailyProxy(proxy: DailyProxy): Promise<DailyProxy[]> {
  const db = await initDatabase();
  db.run(
    `DELETE FROM daily_proxies WHERE date_iso = ? AND period_number = ? AND class_label = ? AND section = ?`,
    [proxy.dateIso, proxy.periodNumber, proxy.classLabel, proxy.section]
  );
  db.run(
    `INSERT INTO daily_proxies (
      id, date_iso, day_name, period_number, class_label, section,
      absent_teacher_id, subject, substitute_teacher_id, assigned_at, whatsapp_notified
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      proxy.id,
      proxy.dateIso,
      proxy.dayName,
      proxy.periodNumber,
      proxy.classLabel,
      proxy.section,
      proxy.absentTeacherId,
      proxy.subject,
      proxy.substituteTeacherId,
      proxy.assignedAt,
      proxy.whatsappNotified ? 1 : 0,
    ]
  );
  await saveDb();
  return getDailyProxies(proxy.dateIso);
}

export async function markProxiesWhatsappNotified(dateIso: string): Promise<DailyProxy[]> {
  const db = await initDatabase();
  db.run('UPDATE daily_proxies SET whatsapp_notified = 1 WHERE date_iso = ?', [dateIso]);
  await saveDb();
  return getDailyProxies(dateIso);
}

export async function getDailyOverride(dateIso: string): Promise<DailyOverrideState> {
  const db = await initDatabase();
  const rows = queryAll<Record<string, unknown>>(
    db,
    'SELECT * FROM daily_overrides WHERE date_iso = ?',
    [dateIso]
  );
  if (rows.length === 0) {
    return { dateIso, offClasses: [], closesAfterTiffin: false };
  }
  const r = rows[0];
  return {
    dateIso,
    offClasses: JSON.parse(String(r.off_classes_json ?? '[]')) as string[],
    closesAfterTiffin: Number(r.closes_after_tiffin ?? 0) === 1,
  };
}

export async function saveDailyOverride(state: DailyOverrideState): Promise<DailyOverrideState> {
  const db = await initDatabase();
  db.run(
    `INSERT OR REPLACE INTO daily_overrides (date_iso, off_classes_json, closes_after_tiffin)
     VALUES (?, ?, ?)`,
    [state.dateIso, JSON.stringify(state.offClasses), state.closesAfterTiffin ? 1 : 0]
  );
  await saveDb();
  return getDailyOverride(state.dateIso);
}

export interface LocalBackupPayload {
  app: 'PB School Routine';
  version: number;
  exportedAt: string;
  profile: SchoolProfile | null;
  teachers: Teacher[];
  classSubjects: ClassSubjectConfig[];
  customSubjects: string[];
  routineSlots: RoutineSlot[];
  routineSettings: RoutineSettings;
}

export async function exportFullBackupJson(): Promise<string> {
  const profile = await getSchoolProfile();
  const teachers = await getTeachers();
  const labels = profile
    ? generateClassLabels(profile.totalClasses, profile.startClassNumber)
    : [];
  const classSubjects = labels.length ? await getClassSubjects(labels) : [];
  const customSubjects = await getCustomSubjects();
  const routineSlots = await getRoutineSlots();
  const routineSettings = await getRoutineSettings();

  const payload: LocalBackupPayload = {
    app: 'PB School Routine',
    version: 2,
    exportedAt: new Date().toISOString(),
    profile,
    teachers,
    classSubjects,
    customSubjects,
    routineSlots,
    routineSettings,
  };
  return JSON.stringify(payload, null, 2);
}

export async function importFullBackupJson(jsonText: string): Promise<void> {
  const parsed = JSON.parse(jsonText) as LocalBackupPayload;
  if (!parsed || parsed.app !== 'PB School Routine') {
    throw new Error('Invalid backup file: not a PB School Routine backup.');
  }
  const db = await initDatabase();
  if (parsed.profile) {
    await saveSchoolProfile(parsed.profile);
  }
  db.run('DELETE FROM teachers');
  for (const t of parsed.teachers ?? []) {
    await upsertTeacher(t);
  }
  for (const cs of parsed.customSubjects ?? []) {
    await registerCustomSubject(cs);
  }
  for (const cfg of parsed.classSubjects ?? []) {
    await saveClassSubjects(cfg.classLabel, cfg.subjects);
  }
  if (parsed.routineSlots) {
    await replaceAllRoutineSlots(parsed.routineSlots);
  }
  if (parsed.routineSettings) {
    await saveRoutineSettings(parsed.routineSettings);
  }
  await saveDb();
}
