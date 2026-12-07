import React, { useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  Flame,
  HardDrive,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  Settings2,
  Sun,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getGradeBadgeStyle, SUBJECT_LIST } from '../data/subjects';
import { computeSubjectReadiness, daysUntilExam } from '../lib/engine';
import { SubjectId } from '../types';

export const ProfileScreen: React.FC = () => {
  const {
    progressMap,
    settings,
    streak,
    updateSettings,
    updateExamDate,
    toggleTheme,
    resetLocalProgress,
    resetSubjectProgress,
    exportBackupJson,
    importBackupJson,
    user,
    syncStatus,
    supabaseConfigured,
    authLoading,
    signIn,
    signUp,
    signOut,
    syncNow,
  } = useApp();

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [confirmReset, setConfirmReset] = useState<SubjectId | 'all' | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDownloadBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `katedra-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importBackupJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const readinessList = useMemo(
    () =>
      SUBJECT_LIST.map((subj) => ({
        meta: subj,
        stats: computeSubjectReadiness(subj.id, progressMap, settings.swapThreshold),
      })),
    [progressMap, settings.swapThreshold]
  );

  const totalMasteredQuestions = readinessList.reduce(
    (acc, r) => acc + r.stats.retiredVariantsCount,
    0
  );
  const totalBankQuestions = readinessList.reduce(
    (acc, r) => acc + r.stats.totalQuestions,
    0
  );

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      if (authMode === 'signin') {
        await signIn(email.trim(), password);
      } else {
        await signUp(email.trim(), password);
      }
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication error.');
    }
  };

  const getHeatCellClass = (masteryPct: number, totalQ: number, mistakes: number) => {
    if (totalQ === 0) return 'bg-paper-subtle text-ink-faint border-paper-border';
    if (mistakes > 0) return 'bg-rose-500/20 text-rose-800 dark:text-rose-200 border-rose-500/40';
    if (masteryPct >= 80)
      return 'bg-emerald-500/25 text-emerald-900 dark:text-emerald-200 border-emerald-500/40';
    if (masteryPct >= 40)
      return 'bg-amber-500/20 text-amber-900 dark:text-amber-200 border-amber-500/40';
    return 'bg-paper-subtle text-ink-muted border-paper-border';
  };

  return (
    <div className="space-y-7">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
          Analytics · Study Progress · Preferences
        </p>
        <h1 className="mt-1.5 font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-ink">
          Analytics &amp; Account
        </h1>
      </header>

      {/* Top KPI + VŠFS Grade Predictor */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {readinessList.map(({ meta, stats }) => (
          <div
            key={meta.id}
            className="rounded-2xl border border-paper-border bg-paper-card p-5 shadow-editorial"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold ${meta.badgeClass}`}
              >
                {meta.shortName}
              </span>
              {stats.isCalibrated ? (
                <span
                  className={`inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg border px-2 font-mono text-sm font-bold ${getGradeBadgeStyle(
                    stats.predictedGrade
                  )}`}
                >
                  {stats.predictedGrade}
                </span>
              ) : (
                <span className="rounded-lg border border-paper-border bg-paper-subtle px-2 py-1 font-mono text-[11px] font-semibold text-ink-muted tabular-nums">
                  {stats.answeredQuestionsCount}/{stats.calibrationTarget} Q
                </span>
              )}
            </div>

            <div className="mt-3 flex items-baseline justify-between text-xs text-ink-muted">
              <span>
                Mastery: <strong className="font-mono text-ink">{stats.masteryPct}%</strong>
              </span>
              <span>
                Current form:{' '}
                <strong className="font-mono text-ink">
                  {stats.accuracyRatio !== null
                    ? `${Math.round(stats.accuracyRatio * 100)}%`
                    : '—'}
                </strong>
              </span>
            </div>

            {/* 12-Topic Mastery Heatmap */}
            <div className="mt-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-faint mb-1.5">
                12-Lecture Mastery Heatmap
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {stats.topicStats.map((t) => (
                  <div
                    key={t.topicNumber}
                    title={`Lecture ${t.topicNumber}: ${t.title} — ${t.masteryPct}% (${t.totalQuestions} Q, ${t.mistakeCount} mistakes)`}
                    className={`flex h-8 items-center justify-center rounded-md border font-mono text-[11px] font-semibold ${getHeatCellClass(
                      t.masteryPct,
                      t.totalQuestions,
                      t.mistakeCount
                    )}`}
                  >
                    {t.topicNumber}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* Study Streak & Mastered Questions Summary */}
      <section className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border border-paper-border bg-paper-card p-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono text-xl font-semibold text-ink tabular-nums">
              {streak.days} {streak.days === 1 ? 'day' : 'days'}
            </div>
            <div className="text-xs text-ink-muted">Current study streak</div>
          </div>
        </div>
        <div className="rounded-2xl border border-paper-border bg-paper-card p-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono text-xl font-semibold text-ink tabular-nums">
              {totalMasteredQuestions} / {totalBankQuestions}
            </div>
            <div className="text-xs text-ink-muted">Mastered Questions</div>
          </div>
        </div>
      </section>

      {/* Study Storage & Cloud Sync Section */}
      <section className="rounded-2xl border border-paper-border bg-paper-card p-5 sm:p-6 shadow-editorial space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-paper-border">
          <div className="flex items-center gap-2.5">
            {syncStatus === 'synced' ? (
              <Cloud className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            ) : !supabaseConfigured ? (
              <HardDrive className="h-5 w-5 text-ink-muted" />
            ) : (
              <CloudOff className="h-5 w-5 text-ink-faint" />
            )}
            <div>
              <h2 className="font-editorial text-xl font-medium text-ink">
                Account &amp; Device Sync
              </h2>
              <p className="text-xs text-ink-muted">
                {user
                  ? `Connected account: ${user.email}`
                  : 'Local Study Mode · saved automatically on this device'}
              </p>
            </div>
          </div>

          {user && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={syncNow}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-paper-border bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper-subtle"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                />
                <span>Sync Now</span>
              </button>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>

        {!supabaseConfigured ? (
          <div className="rounded-xl border border-paper-border bg-paper-subtle/55 p-4 flex items-start gap-3">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs leading-relaxed">
              <div className="font-semibold text-ink">Local Study Mode</div>
              <p className="text-ink-muted">
                Your study progress, Mistakes Pool, and saved terms are stored automatically in
                this browser. Cloud account sign-in will appear here automatically once enabled.
              </p>
            </div>
          </div>
        ) : !user ? (
          <form onSubmit={handleAuthSubmit} className="max-w-md space-y-3">
            <div className="inline-flex rounded-xl bg-paper-subtle p-1 border border-paper-border">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signin');
                  setAuthError(null);
                }}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                  authMode === 'signin'
                    ? 'bg-paper-card text-ink shadow-xs border border-paper-border'
                    : 'text-ink-muted'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setAuthError(null);
                }}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                  authMode === 'signup'
                    ? 'bg-paper-card text-ink shadow-xs border border-paper-border'
                    : 'text-ink-muted'
                }`}
              >
                Sign Up
              </button>
            </div>

            <div className="space-y-2.5">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (e.g., student@vsfs.cz)"
                className="w-full min-h-[44px] rounded-xl border border-paper-border bg-paper px-3.5 py-2 text-sm text-ink focus:border-ink focus:outline-none"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min. 6 characters)"
                className="w-full min-h-[44px] rounded-xl border border-paper-border bg-paper px-3.5 py-2 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </div>

            {authError && (
              <p className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {authError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={authLoading}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-paper hover:opacity-90 disabled:opacity-60"
              >
                {authMode === 'signin' ? (
                  <>
                    <LogIn className="h-4 w-4" />
                    <span>{authLoading ? 'Signing in...' : 'Sign In & Sync'}</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    <span>{authLoading ? 'Creating account...' : 'Create Account'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <p className="text-xs text-emerald-700 dark:text-emerald-300">
            Every answer is saved immediately both locally and to your synced cloud account.
          </p>
        )}
      </section>

      {/* Settings Section */}
      <section className="rounded-2xl border border-paper-border bg-paper-card p-5 sm:p-6 shadow-editorial space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-paper-border">
          <Settings2 className="h-4 w-4 text-ink-muted" />
          <h2 className="font-editorial text-xl font-medium text-ink">Study Preferences</h2>
        </div>

        {/* Display Name & Theme */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ink mb-1.5">Display Name</label>
            <input
              type="text"
              value={settings.displayName}
              onChange={(e) => updateSettings({ displayName: e.target.value })}
              placeholder="e.g., Alex"
              className="w-full min-h-[42px] rounded-xl border border-paper-border bg-paper px-3.5 py-2 text-sm text-ink focus:border-ink focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-1.5">Color Theme</label>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-paper-border bg-paper px-3.5 py-2 text-sm font-medium text-ink hover:bg-paper-subtle"
            >
              <span className="flex items-center gap-2">
                {settings.theme === 'dark' ? (
                  <Moon className="h-4 w-4" />
                ) : (
                  <Sun className="h-4 w-4" />
                )}
                <span>
                  {settings.theme === 'dark' ? 'Dark Mode' : 'Warm Paper Light'}
                </span>
              </span>
              <span className="font-mono text-xs text-ink-faint">Switch</span>
            </button>
          </div>
        </div>

        {/* Mastery Threshold */}
        <div>
          <label className="block text-xs font-semibold text-ink mb-1">
            Mastery Threshold (Fresh Question Variations)
          </label>
          <p className="text-xs text-ink-muted mb-2.5">
            Correct answers needed before a question is marked mastered and rotates to a fresh
            variation:
          </p>
          <div className="inline-flex gap-2">
            {[2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => updateSettings({ swapThreshold: n })}
                className={`flex h-11 w-12 items-center justify-center rounded-xl border font-mono text-sm font-semibold transition-all ${
                  settings.swapThreshold === n
                    ? 'border-ink bg-ink text-paper'
                    : 'border-paper-border bg-paper text-ink hover:bg-paper-subtle'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        {/* Editable Exam Dates */}
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink mb-2.5">
            <Calendar className="h-3.5 w-3.5 text-ink-muted" />
            <span>Exam Dates (dynamically scale spaced review intervals)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {SUBJECT_LIST.map((subj) => (
              <div
                key={subj.id}
                className="rounded-xl border border-paper-border bg-paper p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">{subj.shortName}</span>
                  <span className="font-mono text-[11px] text-ink-faint">
                    {daysUntilExam(settings.examDates[subj.id])}d left
                  </span>
                </div>
                <input
                  type="date"
                  value={settings.examDates[subj.id]}
                  onChange={(e) => updateExamDate(subj.id, e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-paper-border bg-paper-card px-2.5 py-1 text-xs font-mono text-ink"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Backup & Restore + Per-Course Reset */}
        <div className="pt-4 border-t border-paper-border space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-ink">Progress Backup (.json)</div>
              <div className="text-xs text-ink-faint">
                Save or restore your progress, Mistakes Pool, and glossary across browsers offline
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-paper-border bg-paper px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-paper-subtle"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Backup</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-paper-border bg-paper px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-paper-subtle"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Restore Backup</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-paper-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-ink">Reset Progress (Per Course or All)</div>
              <div className="text-xs text-ink-faint">
                Restart a single course fresh before an exam without losing your other two courses
              </div>
            </div>

            {confirmReset === null ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {SUBJECT_LIST.map((subj) => (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => setConfirmReset(subj.id)}
                    className="min-h-[36px] rounded-xl border border-paper-border bg-paper px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:border-rose-500/40 hover:text-rose-700 dark:hover:text-rose-300"
                  >
                    Reset {subj.shortName}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setConfirmReset('all')}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-rose-500/35 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Reset All</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                  Reset {confirmReset === 'all' ? 'ALL 3 courses' : SUBJECT_LIST.find((s) => s.id === confirmReset)?.shortName}?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (confirmReset === 'all') {
                      resetLocalProgress();
                    } else {
                      resetSubjectProgress(confirmReset);
                    }
                    setConfirmReset(null);
                  }}
                  className="min-h-[36px] rounded-xl bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(null)}
                  className="min-h-[36px] rounded-xl border border-paper-border px-3 py-1.5 text-xs text-ink-muted"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
