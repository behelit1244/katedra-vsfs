import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Cloud,
  CloudOff,
  Compass,
  GraduationCap,
  Landmark,
  LineChart,
  Moon,
  RefreshCw,
  Scale,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppScreen } from '../types';
import { SUBJECT_LIST } from '../data/subjects';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const {
    screen,
    setScreen,
    activeSession,
    progressMap,
    savedTerms,
    settings,
    toggleTheme,
    syncStatus,
    user,
    toasts,
  } = useApp();

  const [mobileSubjectsOpen, setMobileSubjectsOpen] = useState(false);

  const mistakeCount = useMemo(
    () => Object.values(progressMap).filter((p) => p.inMistakePool).length,
    [progressMap]
  );

  // During active Study Cockpit, hide all navigation chrome for pure distraction-free focus
  if (activeSession) {
    return (
      <div className="min-h-dvh bg-paper text-ink">
        {children}
        <ToastStack toasts={toasts} />
      </div>
    );
  }

  const navItems: {
    id: AppScreen;
    label: string;
    icon: React.FC<{ className?: string }>;
    accent?: string;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: Compass },
    { id: 'course-private-law', label: 'Private Law', icon: Scale, accent: '#8B2635' },
    { id: 'course-accounting', label: 'Accounting', icon: Landmark, accent: '#146C53' },
    { id: 'course-economics', label: 'Economics', icon: LineChart, accent: '#1D4ED8' },
    {
      id: 'mistakes',
      label: 'Mistakes Pool',
      icon: AlertTriangle,
      badge: mistakeCount,
    },
    {
      id: 'glossary',
      label: 'Glossary',
      icon: BookOpen,
      badge: savedTerms.length > 0 ? savedTerms.length : undefined,
    },
    { id: 'profile', label: 'Analytics & Sync', icon: UserCircle2 },
  ];

  const isCourseScreen =
    screen === 'course-private-law' ||
    screen === 'course-accounting' ||
    screen === 'course-economics';

  return (
    <div className="min-h-dvh bg-paper text-ink flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar (>= 1024px, sleek 244px) */}
      <aside className="hidden lg:flex lg:w-[244px] lg:shrink-0 lg:flex-col lg:fixed lg:inset-y-0 border-r border-paper-border bg-paper-card/80 backdrop-blur-sm">
        <div className="px-5 pt-6 pb-5 border-b border-paper-border/80">
          <button
            type="button"
            onClick={() => setScreen('dashboard')}
            className="flex items-center gap-2.5 text-left group"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-paper shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="font-editorial text-lg font-semibold leading-tight tracking-tight text-ink">
                Katedra
              </div>
              <div className="text-[11px] font-medium tracking-wide text-ink-faint">
                VŠFS Prep Studio
              </div>
            </div>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
          {navItems.map((item, idx) => {
            const Icon = item.icon;
            const active = screen === item.id;
            const showDivider = idx === 1 || idx === 4;
            return (
              <React.Fragment key={item.id}>
                {showDivider && (
                  <div className="my-2.5 px-2.5 pt-2 border-t border-paper-border/70">
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-faint">
                      {idx === 1 ? 'VŠFS Courses' : 'Study Tools'}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setScreen(item.id)}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                    active
                      ? 'bg-paper-subtle text-ink shadow-xs border border-paper-border/80'
                      : 'text-ink-muted hover:bg-paper-subtle/60 hover:text-ink border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                      style={
                        item.accent
                          ? {
                              color: item.accent,
                              backgroundColor: active ? `${item.accent}18` : 'transparent',
                            }
                          : undefined
                      }
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                        item.id === 'mistakes'
                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          : 'bg-paper-border/80 text-ink-muted'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Sidebar Footer: Sync Pill + Theme Toggle */}
        <div className="p-3.5 border-t border-paper-border space-y-2">
          <button
            type="button"
            onClick={() => setScreen('profile')}
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-paper-border bg-paper px-3 py-2 text-xs hover:bg-paper-subtle transition-colors"
          >
            <span className="flex items-center gap-2 min-w-0">
              {syncStatus === 'synced' ? (
                <Cloud className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : syncStatus === 'syncing' ? (
                <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-amber-600" />
              ) : (
                <CloudOff className="h-3.5 w-3.5 shrink-0 text-ink-faint" />
              )}
              <span className="truncate text-ink-muted font-medium">
                {user
                  ? syncStatus === 'syncing'
                    ? 'Syncing...'
                    : 'Cloud Synced'
                  : 'Guest Mode'}
              </span>
            </span>
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                syncStatus === 'synced'
                  ? 'bg-emerald-500'
                  : syncStatus === 'syncing'
                  ? 'bg-amber-500'
                  : 'bg-ink-faint/50'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-ink-muted hover:bg-paper-subtle hover:text-ink transition-colors"
          >
            <span className="flex items-center gap-2">
              {settings.theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
              <span>{settings.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </span>
            <span className="font-mono text-[10px] text-ink-faint">
              {settings.theme === 'dark' ? 'LIGHT' : 'DARK'}
            </span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Header (< 1024px) */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-paper-border bg-paper-card/90 backdrop-blur-md px-4 py-3">
        <button
          type="button"
          onClick={() => setScreen('dashboard')}
          className="flex items-center gap-2"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-paper">
            <GraduationCap className="h-4 w-4" />
          </div>
          <div className="text-left">
            <div className="font-editorial text-base font-semibold leading-none text-ink">
              Katedra
            </div>
            <div className="text-[10px] font-medium text-ink-faint mt-0.5">VŠFS Prep Studio</div>
          </div>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScreen('profile')}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-paper-border bg-paper px-2.5 py-1 text-[11px] font-medium text-ink-muted"
          >
            {syncStatus === 'synced' ? (
              <Cloud className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <CloudOff className="h-3.5 w-3.5 text-ink-faint" />
            )}
            <span>{user ? 'Cloud' : 'Guest'}</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-paper-border bg-paper text-ink-muted"
            aria-label="Toggle color theme"
          >
            {settings.theme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 lg:pl-[244px] pb-24 lg:pb-12">
        <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-10 py-6 lg:py-9">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Subject Picker Sheet */}
      {mobileSubjectsOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 flex items-end bg-black/40 backdrop-blur-[1px]"
          onClick={() => setMobileSubjectsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-2xl border-t border-paper-border bg-paper-card p-5 pb-8 shadow-popover animate-sheet-up"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-editorial text-lg font-semibold text-ink">
                Choose a VŠFS Course
              </h3>
              <button
                type="button"
                onClick={() => setMobileSubjectsOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-paper-subtle text-ink-muted"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              {SUBJECT_LIST.map((subj) => (
                <button
                  key={subj.id}
                  type="button"
                  onClick={() => {
                    setScreen(`course-${subj.id}` as AppScreen);
                    setMobileSubjectsOpen(false);
                  }}
                  className="flex w-full min-h-[56px] items-center justify-between rounded-xl border border-paper-border bg-paper p-3.5 text-left active:scale-[0.99] transition-transform"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: subj.accent }}
                    />
                    <div>
                      <div className="text-sm font-semibold text-ink">{subj.name}</div>
                      <div className="text-xs text-ink-muted">{subj.code} · {subj.professor}</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Tab Bar (< 1024px, >= 44px tap targets) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-paper-border bg-paper-card/95 backdrop-blur-md pb-safe"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5">
          {[
            {
              key: 'home',
              label: 'Home',
              icon: Compass,
              active: screen === 'dashboard',
              onClick: () => setScreen('dashboard'),
            },
            {
              key: 'subjects',
              label: 'Courses',
              icon: GraduationCap,
              active: isCourseScreen || mobileSubjectsOpen,
              onClick: () => setMobileSubjectsOpen(true),
            },
            {
              key: 'mistakes',
              label: 'Mistakes',
              icon: AlertTriangle,
              active: screen === 'mistakes',
              badge: mistakeCount,
              onClick: () => setScreen('mistakes'),
            },
            {
              key: 'glossary',
              label: 'Glossary',
              icon: BookOpen,
              active: screen === 'glossary',
              onClick: () => setScreen('glossary'),
            },
            {
              key: 'profile',
              label: 'Analytics',
              icon: UserCircle2,
              active: screen === 'profile',
              onClick: () => setScreen('profile'),
            },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={tab.onClick}
                className={`relative flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] font-medium transition-colors ${
                  tab.active ? 'text-ink' : 'text-ink-faint'
                }`}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" />
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[9px] font-bold text-white">
                      {tab.badge}
                    </span>
                  )}
                </span>
                <span className="truncate max-w-full">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <ToastStack toasts={toasts} />
    </div>
  );
};

const ToastStack: React.FC<{ toasts: { id: string; message: string; tone: string }[] }> = ({
  toasts,
}) => {
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:max-w-md z-50 space-y-2 pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium shadow-popover animate-fade-scale ${
            t.tone === 'success'
              ? 'border-emerald-500/40 bg-paper-card text-ink'
              : t.tone === 'warning'
              ? 'border-amber-500/40 bg-paper-card text-ink'
              : 'border-paper-border bg-paper-card text-ink'
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
};
