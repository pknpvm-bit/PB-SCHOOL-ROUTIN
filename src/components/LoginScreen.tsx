import React, { useState } from 'react';
import { ArrowRight, Database, Lock, Smartphone } from 'lucide-react';
import type { AppSession } from '../types/school';
import { PageAlponaBackground, PageAlponaDivider } from './AlponaArtwork';
import { BrandLogo } from './BrandLogo';

interface LoginScreenProps {
  session: AppSession;
  hasExistingSchool: boolean;
  existingSchoolName?: string;
  onLogin: (schoolCode: string, adminName: string) => Promise<void>;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  session,
  hasExistingSchool,
  existingSchoolName,
  onLogin,
}) => {
  const [schoolCode, setSchoolCode] = useState(session.schoolCode || 'PBSCHOOL');
  const [adminName, setAdminName] = useState(session.adminName || 'School Admin');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolCode.trim()) {
      setError('Please enter your School Code or UDISE ID.');
      return;
    }
    if (!adminName.trim()) {
      setError('Please enter the School Admin / HT / TIC name.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onLogin(schoolCode.trim(), adminName.trim());
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-8 relative overflow-hidden">
      <PageAlponaBackground page="dashboard" />
      <div className="relative z-10 w-full max-w-md mx-auto space-y-3">
        <PageAlponaDivider page="dashboard" label="PB School Routine" />
        <div className="bg-white/94 backdrop-blur-xs rounded-3xl border border-indigo-900/15 shadow-sm p-6 sm:p-8">
          <div className="flex flex-col items-center text-center mb-7">
            <BrandLogo size="lg" showWordmark={false} />
            <h1 className="mt-4 text-2xl font-display font-extrabold tracking-tight text-slate-900">
              PB School Routine
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 max-w-xs">
              {hasExistingSchool && existingSchoolName
                ? `Welcome back to ${existingSchoolName}`
                : 'Offline-first Android school timetable & daily proxy manager'}
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="school-code"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                School ID / Code
              </label>
              <input
                id="school-code"
                type="text"
                value={schoolCode}
                onChange={(e) => setSchoolCode(e.target.value)}
                placeholder="e.g. PBSCHOOL or UDISE Code"
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
                required
              />
            </div>

            <div>
              <label
                htmlFor="admin-name"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                School Admin / HT / TIC Name
              </label>
              <input
                id="admin-name"
                type="text"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="Enter your name"
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
                required
              />
            </div>

            <div>
              <label
                htmlFor="school-pin"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Device Passcode (Optional)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="school-pin"
                  type="password"
                  inputMode="numeric"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Optional local PIN"
                  className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] mt-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-60"
            >
              <span>
                {submitting
                  ? 'Opening Local SQLite Store...'
                  : hasExistingSchool
                    ? 'Sign In to School Dashboard'
                    : 'Continue to School Setup'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 space-y-2.5 text-xs text-slate-500">
            <div className="flex items-center gap-2.5">
              <Database className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>
                All teachers, subjects, routines & proxies stay stored offline in local Android SQLite.
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <Smartphone className="w-4 h-4 text-slate-500 shrink-0" />
              <span>
                WhatsApp group alerts only send when approved by School Admin with internet access.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
