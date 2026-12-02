import React from 'react';
import {
  BookOpen,
  Building2,
  CalendarCog,
  CalendarPlus,
  Edit3,
  LayoutDashboard,
  LogOut,
  Printer,
  School,
  Users,
  X,
} from 'lucide-react';
import type { DrawerPage, SchoolProfile } from '../types/school';
import { BrandLogo } from './BrandLogo';

interface SideDrawerProps {
  open: boolean;
  activePage: DrawerPage;
  profile: SchoolProfile;
  onClose: () => void;
  onNavigate: (page: DrawerPage) => void;
  onLogout: () => void;
}

const MENU_ITEMS: Array<{
  id: DrawerPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'teachers', label: 'Teacher Information', icon: Users },
  { id: 'classes', label: 'Class & Section', icon: School },
  { id: 'subjects', label: 'Subject Information', icon: BookOpen },
  { id: 'auto-routine', label: 'Auto Routine Maker', icon: CalendarCog },
  { id: 'manual-routine', label: 'Manual Routine', icon: CalendarPlus },
  { id: 'edit-routine', label: 'Edit Routine', icon: Edit3 },
  { id: 'print-save', label: 'Print & Save', icon: Printer },
  { id: 'school-profile', label: 'School Profile Update', icon: Building2 },
];

export const SideDrawer: React.FC<SideDrawerProps> = ({
  open,
  activePage,
  profile,
  onClose,
  onNavigate,
  onLogout,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Navigation Menu"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 w-[84vw] max-w-[320px] h-full bg-white shadow-2xl flex flex-col justify-between overflow-hidden">
        <div>
          {/* Top Brand & Close */}
          <div className="px-5 pt-5 pb-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <BrandLogo size="sm" subtitle={profile.schoolName} />
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Exact Ordered 1–9 Navigation Items */}
          <nav className="px-3 py-3 space-y-1 overflow-y-auto max-h-[calc(100vh-165px)]">
            {MENU_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    onClose();
                  }}
                  className={`w-full min-h-[46px] px-3.5 py-2 rounded-xl flex items-center gap-3.5 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-700 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 shrink-0 ${
                      isActive ? 'text-indigo-100' : 'text-slate-500'
                    }`}
                  />
                  <span className="truncate flex-1">{item.label}</span>
                  <span
                    className={`text-xs tabular-nums ${
                      isActive ? 'text-indigo-200' : 'text-slate-400'
                    }`}
                  >
                    {idx + 1}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Item 10: Log Out pinned at very bottom */}
        <div className="p-3 border-t border-slate-100 bg-slate-50/80 pb-safe">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl flex items-center gap-3.5 text-left text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            <span className="flex-1">Log Out</span>
            <span className="text-xs text-red-400 tabular-nums">10</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
