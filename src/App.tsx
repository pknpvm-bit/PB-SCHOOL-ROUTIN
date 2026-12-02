import { useCallback, useEffect, useState } from 'react';
import { Clock, Menu } from 'lucide-react';
import {
  HeaderBorderAlpona,
  HeaderCornerAlpona,
  HeaderRotatingAlpona,
  PageAlponaBackground,
  PageAlponaDivider,
} from './components/AlponaArtwork';
import { AutoRoutineView } from './components/AutoRoutineView';
import { BrandLogo } from './components/BrandLogo';
import {
  ClassSectionView,
  SubjectInformationView,
} from './components/ClassAndSubjectViews';
import { DashboardView } from './components/DashboardView';
import { EditRoutineView } from './components/EditRoutineView';
import { LoginScreen } from './components/LoginScreen';
import { ManualRoutineView } from './components/ManualRoutineView';
import { PrintAndSaveView } from './components/PrintAndSaveView';
import { SchoolProfileWizard } from './components/SchoolProfileWizard';
import { SideDrawer } from './components/SideDrawer';
import { TeacherInformationView } from './components/TeacherInformationView';
import { generateClassLabels } from './constants/schoolConstants';
import {
  clearAbsencesForOtherDates,
  deleteSingleRoutineSlot,
  deleteTeacherById,
  getClassSubjects,
  getCustomSubjects,
  getDailyAbsences,
  getDailyOverride,
  getDailyProxies,
  getRoutineSettings,
  getRoutineSlots,
  getSchoolProfile,
  getSession,
  getTeachers,
  loginSchoolUser,
  logoutSchoolUser,
  markProxiesWhatsappNotified,
  registerCustomSubject,
  replaceAllRoutineSlots,
  saveClassSubjects,
  saveDailyOverride,
  saveDailyProxy,
  saveRoutineSettings,
  saveSchoolProfile,
  toggleSlotLock,
  toggleTeacherAbsence,
  upsertSingleRoutineSlot,
  upsertTeacher,
} from './db/sqliteEngine';
import type {
  AppSession,
  ClassSubjectConfig,
  DailyAbsence,
  DailyOverrideState,
  DailyProxy,
  DayOfWeek,
  DrawerPage,
  RoutineSettings,
  RoutineSlot,
  SchoolProfile,
  Teacher,
} from './types/school';

function getTodayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const PAGE_TITLES: Record<DrawerPage, string> = {
  dashboard: 'Dashboard',
  teachers: 'Teacher Information',
  classes: 'Class & Section',
  subjects: 'Subject Information',
  'auto-routine': 'Auto Routine Maker',
  'manual-routine': 'Manual Routine',
  'edit-routine': 'Edit Routine',
  'print-save': 'Print & Save',
  'school-profile': 'School Profile Update',
};

export default function App() {
  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState('');
  const [session, setSession] = useState<AppSession | null>(null);
  const [profile, setProfile] = useState<SchoolProfile | null>(null);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classSubjects, setClassSubjects] = useState<ClassSubjectConfig[]>([]);
  const [customSubjects, setCustomSubjects] = useState<string[]>([]);
  const [routineSlots, setRoutineSlots] = useState<RoutineSlot[]>([]);
  const [routineSettings, setRoutineSettings] = useState<RoutineSettings | null>(null);
  const [absencesToday, setAbsencesToday] = useState<DailyAbsence[]>([]);
  const [proxiesToday, setProxiesToday] = useState<DailyProxy[]>([]);
  const [todayIso, setTodayIso] = useState<string>(() => getTodayIsoDate());
  const [dailyOverride, setDailyOverride] = useState<DailyOverrideState>(() => ({
    dateIso: getTodayIsoDate(),
    offClasses: [],
    closesAfterTiffin: false,
  }));
  const [activePage, setActivePage] = useState<DrawerPage>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [clockNow, setClockNow] = useState(() => new Date());

  // Live header clock + midnight date rollover check (auto-clears stale absent/proxy state)
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      setClockNow(now);
      const nextIso = getTodayIsoDate();
      if (nextIso !== todayIso) {
        setTodayIso(nextIso);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [todayIso]);

  const loadAllState = useCallback(async () => {
    try {
      // Auto-clear previous dates' absences & daily proxies whenever date changes
      await clearAbsencesForOtherDates(todayIso);

      const [sess, prof, tchs, custSubj, slots, rSettings, abs, prx, ovr] =
        await Promise.all([
          getSession(),
          getSchoolProfile(),
          getTeachers(),
          getCustomSubjects(),
          getRoutineSlots(),
          getRoutineSettings(),
          getDailyAbsences(todayIso),
          getDailyProxies(todayIso),
          getDailyOverride(todayIso),
        ]);
      setSession(sess);
      setProfile(prof);
      setTeachers(tchs);
      setCustomSubjects(custSubj);
      setRoutineSlots(slots);
      setRoutineSettings(rSettings);
      setAbsencesToday(abs);
      setProxiesToday(prx);
      setDailyOverride(ovr);

      if (prof) {
        const labels = generateClassLabels(prof.totalClasses, prof.startClassNumber);
        const cs = await getClassSubjects(labels);
        setClassSubjects(cs);
      }
      setInitError('');
    } catch (err) {
      console.error('SQLite initialization error:', err);
      setInitError('Could not initialize local SQLite database on this device.');
    } finally {
      setLoading(false);
    }
  }, [todayIso]);

  useEffect(() => {
    void loadAllState();
  }, [loadAllState]);

  const handleLogin = async (schoolCode: string, adminName: string) => {
    const updated = await loginSchoolUser(schoolCode, adminName);
    setSession(updated);
    setActivePage('dashboard');
  };

  const handleLogout = async () => {
    const updated = await logoutSchoolUser();
    setSession(updated);
    setDrawerOpen(false);
  };

  const handleSaveSchoolProfile = async (nextProfile: SchoolProfile) => {
    const saved = await saveSchoolProfile(nextProfile);
    setProfile(saved);
    const sess = await getSession();
    setSession(sess);
    const labels = generateClassLabels(saved.totalClasses, saved.startClassNumber);
    const cs = await getClassSubjects(labels);
    setClassSubjects(cs);
    setActivePage('dashboard');
  };

  const handleSaveTeacher = async (teacher: Teacher) => {
    const updated = await upsertTeacher(teacher);
    setTeachers(updated);
    setCustomSubjects(await getCustomSubjects());
  };

  const handleDeleteTeacher = async (teacherId: string) => {
    const updated = await deleteTeacherById(teacherId);
    setTeachers(updated);
    setRoutineSlots(await getRoutineSlots());
    setAbsencesToday(await getDailyAbsences(todayIso));
  };

  const handleRegisterCustomSubject = async (subjectName: string) => {
    const updated = await registerCustomSubject(subjectName);
    setCustomSubjects(updated);
  };

  const handleSaveClassSubjects = async (classLabel: string, subjects: string[]) => {
    await saveClassSubjects(classLabel, subjects);
    setCustomSubjects(await getCustomSubjects());
    if (profile) {
      const labels = generateClassLabels(profile.totalClasses, profile.startClassNumber);
      setClassSubjects(await getClassSubjects(labels));
    }
  };

  const handleSaveGeneratedRoutine = async (
    slots: RoutineSlot[],
    updatedSettings: RoutineSettings
  ) => {
    const savedSlots = await replaceAllRoutineSlots(slots);
    const savedSettings = await saveRoutineSettings(updatedSettings);
    setRoutineSlots(savedSlots);
    setRoutineSettings(savedSettings);
  };

  const handleReplaceAllSlots = async (slots: RoutineSlot[]) => {
    const savedSlots = await replaceAllRoutineSlots(slots);
    setRoutineSlots(savedSlots);
  };

  const handleSaveManualSlot = async (slot: RoutineSlot) => {
    const savedSlots = await upsertSingleRoutineSlot(slot);
    setRoutineSlots(savedSlots);
  };

  const handleToggleSlotLock = async (slotId: string) => {
    const savedSlots = await toggleSlotLock(slotId);
    setRoutineSlots(savedSlots);
  };

  const handleDeleteManualSlot = async (
    day: DayOfWeek,
    periodNumber: number,
    classLabel: string,
    section: string,
    parallelGroupIndex?: number
  ) => {
    const savedSlots = await deleteSingleRoutineSlot(
      day,
      periodNumber,
      classLabel,
      section,
      parallelGroupIndex
    );
    setRoutineSlots(savedSlots);
  };

  const handleToggleAbsence = async (teacherId: string) => {
    const res = await toggleTeacherAbsence(todayIso, teacherId);
    setAbsencesToday(res.absences);
    setProxiesToday(res.proxies);
  };

  const handleAssignProxy = async (proxy: DailyProxy) => {
    const updated = await saveDailyProxy(proxy);
    setProxiesToday(updated);
  };

  const handleSaveDailyOverride = async (override: DailyOverrideState) => {
    const saved = await saveDailyOverride(override);
    setDailyOverride(saved);
  };

  const handleMarkWhatsappNotified = async () => {
    const updated = await markProxiesWhatsappNotified(todayIso);
    setProxiesToday(updated);
  };

  if (loading || !session) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <BrandLogo size="lg" subtitle="Opening local offline SQLite store..." />
      </div>
    );
  }

  if (initError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-red-200 p-6 text-center space-y-3">
          <div className="text-base font-bold text-red-700">{initError}</div>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadAllState();
            }}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-indigo-700 text-white text-sm font-semibold"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // 1. Login Screen
  if (!session.isLoggedIn) {
    return (
      <LoginScreen
        session={session}
        hasExistingSchool={Boolean(session.setupCompleted && profile)}
        existingSchoolName={profile?.schoolName}
        onLogin={handleLogin}
      />
    );
  }

  // 2. First Login -> School Profile Setup Wizard
  if (!session.setupCompleted || !profile) {
    return (
      <SchoolProfileWizard
        initialProfile={profile}
        isFirstSetup={true}
        onSave={handleSaveSchoolProfile}
      />
    );
  }

  const headerDateLabel = clockNow.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const headerTimeLabel = clockNow.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  // 3. Main Android App Shell (School Dashboard + Bold Traditional Alpana + 10-Item Side Drawer)
  return (
    <div className="pb-alpana-shell min-h-screen bg-slate-50 text-slate-900 pb-10 relative overflow-x-hidden">
      {/* Page-wise Unique Artistic Alpana Background */}
      <PageAlponaBackground page={activePage} />

      {/* Slow-Motion Auto Colour-Changing Top Header + Bold Rotating & Border Alpana */}
      <header className="pb-animated-header relative overflow-hidden text-white border-b-2 border-white/30 pt-safe no-print shadow-md">
        {/* High-contrast dark gradient scrim sits BELOW the bright white Alpana & foreground text */}
        <div
          className="absolute inset-0 z-[1] bg-gradient-to-b from-slate-950/65 via-slate-950/50 to-slate-950/75 pointer-events-none"
          aria-hidden="true"
        />

        {/* Bold Left-Corner Alpana Flourish */}
        <div
          className="absolute -left-10 -bottom-10 z-[2] pointer-events-none select-none"
          aria-hidden="true"
        >
          <HeaderCornerAlpona />
        </div>

        {/* Bold Right-Side Slow-Rotating Circular Alpana Mandala */}
        <div
          className="absolute -right-12 -top-10 sm:-right-8 sm:-top-10 z-[2] pointer-events-none select-none"
          aria-hidden="true"
        >
          <HeaderRotatingAlpona />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-3.5">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-3">
                <div className="bg-white rounded-2xl p-1.5 shadow-lg shrink-0 ring-2 ring-white/40">
                  <BrandLogo size="sm" showWordmark={false} />
                </div>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-3xl font-display font-extrabold tracking-tight text-white drop-shadow-[0_2px_8px_rgba(15,23,42,0.8)] leading-tight truncate">
                    {profile.schoolName}
                  </h1>
                  <div className="mt-1 inline-block rounded-lg bg-slate-950/75 backdrop-blur-xs border border-white/25 px-2.5 py-0.5 text-xs sm:text-sm font-bold text-white shadow-xs">
                    {profile.headRole}: {profile.headName} · {profile.schoolType}
                  </div>
                </div>
              </div>

              {/* Three-Line Menu Button (☰) + Page Pill */}
              <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-slate-100 active:scale-[0.98] text-slate-900 text-sm font-bold inline-flex items-center gap-2 shadow-lg ring-1 ring-slate-950/10 transition-all"
                  aria-label="Open navigation menu"
                >
                  <Menu className="w-5 h-5" />
                  <span>☰ Menu</span>
                </button>
                <span className="rounded-lg bg-slate-950/75 backdrop-blur-xs border border-white/25 px-3 py-1.5 text-xs sm:text-sm font-display font-bold text-white shadow-xs">
                  {PAGE_TITLES[activePage]}
                </span>
              </div>
            </div>

            {/* Live Date & Time inside Header with High-Contrast Backdrop */}
            <div className="flex items-center gap-3 bg-slate-950/80 border border-white/30 backdrop-blur-sm rounded-2xl px-3.5 py-2.5 self-start shrink-0 shadow-lg">
              <Clock className="w-5 h-5 text-amber-200 shrink-0" />
              <div className="text-right">
                <div className="text-[11px] font-semibold text-white/95 leading-tight">
                  {headerDateLabel}
                </div>
                <div className="text-base sm:text-lg font-mono font-bold tabular-nums text-white leading-tight mt-0.5">
                  {headerTimeLabel}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Scalloped Traditional Alpana Border */}
        <div className="relative z-[3]">
          <HeaderBorderAlpona />
        </div>
      </header>

      {/* Main Content Container */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-3.5 space-y-3.5">
        <PageAlponaDivider page={activePage} label={PAGE_TITLES[activePage]} />
        {activePage === 'dashboard' && (
          <DashboardView
            profile={profile}
            teachers={teachers}
            routineSlots={routineSlots}
            absencesToday={absencesToday}
            proxiesToday={proxiesToday}
            dailyOverride={dailyOverride}
            todayIso={todayIso}
            onToggleAbsence={handleToggleAbsence}
            onAssignProxy={handleAssignProxy}
            onSaveDailyOverride={handleSaveDailyOverride}
            onMarkWhatsappNotified={handleMarkWhatsappNotified}
            onNavigate={setActivePage}
          />
        )}

        {activePage === 'teachers' && (
          <TeacherInformationView
            profile={profile}
            teachers={teachers}
            routineSlots={routineSlots}
            customSubjects={customSubjects}
            onSaveTeacher={handleSaveTeacher}
            onDeleteTeacher={handleDeleteTeacher}
            onRegisterCustomSubject={handleRegisterCustomSubject}
          />
        )}

        {activePage === 'classes' && (
          <ClassSectionView
            profile={profile}
            teachers={teachers}
            classSubjects={classSubjects}
            routineSlots={routineSlots}
            onNavigate={setActivePage}
          />
        )}

        {activePage === 'subjects' && (
          <SubjectInformationView
            profile={profile}
            classSubjects={classSubjects}
            customSubjects={customSubjects}
            onSaveClassSubjects={handleSaveClassSubjects}
            onRegisterCustomSubject={handleRegisterCustomSubject}
          />
        )}

        {activePage === 'auto-routine' && routineSettings && (
          <AutoRoutineView
            profile={profile}
            teachers={teachers}
            classSubjects={classSubjects}
            customSubjects={customSubjects}
            routineSlots={routineSlots}
            settings={routineSettings}
            onSaveGeneratedRoutine={handleSaveGeneratedRoutine}
            onNavigate={setActivePage}
          />
        )}

        {activePage === 'manual-routine' && routineSettings && (
          <ManualRoutineView
            profile={profile}
            teachers={teachers}
            classSubjects={classSubjects}
            customSubjects={customSubjects}
            routineSlots={routineSlots}
            routineSettings={routineSettings}
            onSaveSlot={handleSaveManualSlot}
            onDeleteSlot={handleDeleteManualSlot}
            onReplaceAllSlots={handleReplaceAllSlots}
          />
        )}

        {activePage === 'edit-routine' && (
          <EditRoutineView
            profile={profile}
            teachers={teachers}
            classSubjects={classSubjects}
            customSubjects={customSubjects}
            routineSlots={routineSlots}
            onToggleSlotLock={handleToggleSlotLock}
            onSaveSlot={handleSaveManualSlot}
            onReplaceAllSlots={handleReplaceAllSlots}
          />
        )}

        {activePage === 'print-save' && (
          <PrintAndSaveView
            profile={profile}
            teachers={teachers}
            routineSlots={routineSlots}
            absencesToday={absencesToday}
            proxiesToday={proxiesToday}
            dailyOverride={dailyOverride}
          />
        )}

        {activePage === 'school-profile' && (
          <SchoolProfileWizard
            initialProfile={profile}
            isFirstSetup={false}
            onSave={handleSaveSchoolProfile}
            onCancel={() => setActivePage('dashboard')}
            onBackupRestored={loadAllState}
          />
        )}

        <div className="pt-2">
          <PageAlponaDivider page={activePage} />
        </div>
      </main>

      {/* Side Navigation Drawer (☰) — Exact 1–10 Order */}
      <SideDrawer
        open={drawerOpen}
        activePage={activePage}
        profile={profile}
        onClose={() => setDrawerOpen(false)}
        onNavigate={setActivePage}
        onLogout={handleLogout}
      />
    </div>
  );
}
