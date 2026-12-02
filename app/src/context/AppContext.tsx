import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { normalizeTermKey } from '../data';
import { computeUpdatedProgress } from '../lib/engine';
import {
  clearRuntimeSupabaseCredentials,
  deleteSavedTermRemote,
  fetchAllRemoteData,
  getSupabaseClient,
  getSupabaseCredentials,
  insertStudySessionRemote,
  saveRuntimeSupabaseCredentials,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  upsertProfileRemote,
  upsertQuestionProgressRemote,
  upsertSavedTermRemote,
} from '../lib/supabase';
import {
  ActiveSessionConfig,
  AppScreen,
  ConfidenceLevel,
  GlossaryTerm,
  Question,
  QuestionProgress,
  SavedTerm,
  StudySessionRecord,
  StudyStreak,
  SubjectId,
  UserSettings,
} from '../types';

const STORAGE_KEYS = {
  progress: 'katedra_progress_v1',
  sessions: 'katedra_sessions_v1',
  terms: 'katedra_saved_terms_v1',
  settings: 'katedra_settings_v1',
  streak: 'katedra_streak_v1',
  theme: 'katedra_theme',
};

const DEFAULT_SETTINGS: UserSettings = {
  theme: 'light',
  swapThreshold: 3,
  examDates: {
    'private-law': '2026-12-18',
    accounting: '2026-12-21',
    economics: '2026-12-16',
  },
  recallFirstDefault: false,
  highlightTermsDefault: true,
  displayName: '',
};

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning';
}

export type SyncStatus = 'guest' | 'syncing' | 'synced' | 'offline-error';

interface AppContextValue {
  screen: AppScreen;
  setScreen: (screen: AppScreen) => void;
  activeSession: ActiveSessionConfig | null;
  startSession: (config: ActiveSessionConfig) => void;
  exitSession: () => void;

  progressMap: Record<string, QuestionProgress>;
  sessions: StudySessionRecord[];
  savedTerms: SavedTerm[];
  settings: UserSettings;
  streak: StudyStreak;

  /** Immediate per-answer persistence (state + localStorage + background Supabase upsert) */
  recordAnswer: (
    question: Question,
    isCorrect: boolean,
    confidence?: ConfidenceLevel
  ) => {
    updated: QuestionProgress;
    justRetired: boolean;
    justClearedMistake: boolean;
    isHypercorrectionError: boolean;
  };
  /** Directly marks a question into Mistake Pool (e.g. when self-grading a Worked Step as "Didn't know") */
  flagQuestionForMistakes: (question: Question) => void;
  recordCompletedSession: (session: StudySessionRecord) => void;

  toggleSaveTerm: (term: GlossaryTerm, subject: SubjectId) => boolean;
  isTermSaved: (term: string, subject: SubjectId) => boolean;

  updateSettings: (patch: Partial<UserSettings>) => void;
  updateExamDate: (subject: SubjectId, isoDate: string) => void;
  toggleTheme: () => void;
  resetLocalProgress: () => void;

  // Auth & Supabase
  user: User | null;
  syncStatus: SyncStatus;
  supabaseConfigured: boolean;
  supabaseSource: 'env' | 'local' | 'none';
  authLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  connectSupabaseRuntime: (url: string, anonKey: string) => void;
  disconnectSupabaseRuntime: () => void;

  // Toasts
  toasts: ToastItem[];
  pushToast: (message: string, tone?: ToastItem['tone']) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [screen, setScreen] = useState<AppScreen>('dashboard');
  const [activeSession, setActiveSession] = useState<ActiveSessionConfig | null>(null);

  const [progressMap, setProgressMap] = useState<Record<string, QuestionProgress>>(() =>
    readStorage(STORAGE_KEYS.progress, {})
  );
  const [sessions, setSessions] = useState<StudySessionRecord[]>(() =>
    readStorage(STORAGE_KEYS.sessions, [])
  );
  const [savedTerms, setSavedTerms] = useState<SavedTerm[]>(() =>
    readStorage(STORAGE_KEYS.terms, [])
  );
  const [settings, setSettings] = useState<UserSettings>(() => {
    const loaded = readStorage<Partial<UserSettings>>(STORAGE_KEYS.settings, {});
    return {
      ...DEFAULT_SETTINGS,
      ...loaded,
      examDates: {
        ...DEFAULT_SETTINGS.examDates,
        ...(loaded.examDates || {}),
      },
    };
  });
  const [streak, setStreak] = useState<StudyStreak>(() =>
    readStorage(STORAGE_KEYS.streak, { days: 0, lastStudyDate: null })
  );

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('guest');
  const [credRevision, setCredRevision] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Refs to ensure synchronous persistence always sees the latest maps
  const progressRef = useRef(progressMap);
  progressRef.current = progressMap;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const streakRef = useRef(streak);
  streakRef.current = streak;
  const userRef = useRef(user);
  userRef.current = user;

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  // Apply theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, settings.theme);
    } catch {
      // ignore
    }
  }, [settings.theme]);

  // Helper to update daily study streak synchronously
  const touchStreak = useCallback(() => {
    const today = getTodayIso();
    const cur = streakRef.current;
    if (cur.lastStudyDate === today) return cur;

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yIso = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(yesterday.getDate()).padStart(2, '0')}`;

    const next: StudyStreak = {
      days: cur.lastStudyDate === yIso ? cur.days + 1 : 1,
      lastStudyDate: today,
    };
    streakRef.current = next;
    setStreak(next);
    writeStorage(STORAGE_KEYS.streak, next);
    return next;
  }, []);

  // Hydrate & merge with Supabase when user signs in
  const syncWithCloud = useCallback(
    async (activeUser: User) => {
      setSyncStatus('syncing');
      try {
        const remote = await fetchAllRemoteData(activeUser.id);

        // Merge progress by most recent `lastAnsweredAt`
        const mergedProgress: Record<string, QuestionProgress> = { ...progressRef.current };
        for (const [qid, remoteProg] of Object.entries(remote.progressMap)) {
          const localProg = mergedProgress[qid];
          if (
            !localProg ||
            Date.parse(remoteProg.lastAnsweredAt) > Date.parse(localProg.lastAnsweredAt)
          ) {
            mergedProgress[qid] = remoteProg;
          }
        }
        progressRef.current = mergedProgress;
        setProgressMap(mergedProgress);
        writeStorage(STORAGE_KEYS.progress, mergedProgress);

        // Push any local-only progress back to cloud
        for (const [qid, localProg] of Object.entries(mergedProgress)) {
          const remoteProg = remote.progressMap[qid];
          if (
            !remoteProg ||
            Date.parse(localProg.lastAnsweredAt) > Date.parse(remoteProg.lastAnsweredAt)
          ) {
            await upsertQuestionProgressRemote(activeUser.id, localProg);
          }
        }

        // Merge saved terms
        const termMap = new Map<string, SavedTerm>();
        for (const t of remote.savedTerms) termMap.set(t.termKey, t);
        for (const t of readStorage<SavedTerm[]>(STORAGE_KEYS.terms, [])) {
          if (!termMap.has(t.termKey)) {
            termMap.set(t.termKey, t);
            await upsertSavedTermRemote(activeUser.id, t);
          }
        }
        const mergedTerms = Array.from(termMap.values()).sort(
          (a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt)
        );
        setSavedTerms(mergedTerms);
        writeStorage(STORAGE_KEYS.terms, mergedTerms);

        // Merge sessions
        const sessionMap = new Map<string, StudySessionRecord>();
        for (const s of remote.sessions) sessionMap.set(s.id, s);
        for (const s of readStorage<StudySessionRecord[]>(STORAGE_KEYS.sessions, [])) {
          if (!sessionMap.has(s.id)) {
            sessionMap.set(s.id, s);
            await insertStudySessionRemote(activeUser.id, s);
          }
        }
        const mergedSessions = Array.from(sessionMap.values())
          .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))
          .slice(0, 50);
        setSessions(mergedSessions);
        writeStorage(STORAGE_KEYS.sessions, mergedSessions);

        // Merge profile settings
        if (remote.profileSettings) {
          const nextSettings: UserSettings = {
            ...settingsRef.current,
            ...remote.profileSettings,
            examDates: {
              ...settingsRef.current.examDates,
              ...(remote.profileSettings.examDates || {}),
            },
          };
          settingsRef.current = nextSettings;
          setSettings(nextSettings);
          writeStorage(STORAGE_KEYS.settings, nextSettings);
        }

        if (remote.streak && remote.streak.days > streakRef.current.days) {
          streakRef.current = remote.streak;
          setStreak(remote.streak);
          writeStorage(STORAGE_KEYS.streak, remote.streak);
        }

        await upsertProfileRemote(activeUser.id, settingsRef.current, streakRef.current);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('offline-error');
      }
    },
    []
  );

  // Listen for Supabase auth state changes
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setUser(null);
      setSyncStatus('guest');
      return;
    }

    let mounted = true;
    client.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const u = data.session?.user ?? null;
      setUser(u);
      if (u) {
        syncWithCloud(u);
      } else {
        setSyncStatus('guest');
      }
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      if (u) {
        syncWithCloud(u);
      } else {
        setSyncStatus('guest');
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [credRevision, syncWithCloud]);

  // ============================================================================
  // IMMEDIATE PER-ANSWER PERSISTENCE (NEVER WAITS FOR END OF TEST!)
  // ============================================================================
  const recordAnswer = useCallback(
    (question: Question, isCorrect: boolean, confidence?: ConfidenceLevel) => {
      const prev = progressRef.current[question.id];
      const curSettings = settingsRef.current;
      const examDate = curSettings.examDates[question.subject];

      const result = computeUpdatedProgress(
        question,
        prev,
        isCorrect,
        confidence,
        curSettings.swapThreshold,
        examDate
      );

      // 1. Immediately update ref + React state + localStorage synchronously
      const nextMap = {
        ...progressRef.current,
        [question.id]: result.updated,
      };
      progressRef.current = nextMap;
      setProgressMap(nextMap);
      writeStorage(STORAGE_KEYS.progress, nextMap);

      const nextStreak = touchStreak();

      // 2. Micro-toasts for pedagogical milestones
      if (result.justRetired) {
        pushToast(
          `Mastered (${result.updated.correctCount}/${curSettings.swapThreshold}) — a fresh variation will appear next time!`,
          'success'
        );
      } else if (result.justClearedMistake) {
        pushToast('Question mastered (2 correct answers in a row) — cleared from Mistakes Pool!', 'success');
      }

      // 3. Fire immediate background Supabase upsert when signed in
      const activeUser = userRef.current;
      if (activeUser) {
        setSyncStatus('syncing');
        Promise.all([
          upsertQuestionProgressRemote(activeUser.id, result.updated),
          upsertProfileRemote(activeUser.id, curSettings, nextStreak),
        ])
          .then(() => setSyncStatus('synced'))
          .catch(() => setSyncStatus('offline-error'));
      }

      return result;
    },
    [pushToast, touchStreak]
  );

  const flagQuestionForMistakes = useCallback(
    (question: Question) => {
      const prev = progressRef.current[question.id];
      const nowIso = new Date().toISOString();
      const updated: QuestionProgress = {
        questionId: question.id,
        conceptId: question.conceptId,
        subject: question.subject,
        topicNumber: question.topicNumber,
        variantIndex: question.variantIndex,
        correctCount: prev?.correctCount ?? 0,
        wrongCount: (prev?.wrongCount ?? 0) + 1,
        consecutiveCorrect: 0,
        inMistakePool: true,
        mistakeClearStreak: 0,
        lastConfidence: prev?.lastConfidence,
        highConfidenceError: Boolean(prev?.highConfidenceError),
        isRetired: prev?.isRetired ?? false,
        nextReviewAt: nowIso,
        lastAnsweredAt: nowIso,
      };

      const nextMap = { ...progressRef.current, [question.id]: updated };
      progressRef.current = nextMap;
      setProgressMap(nextMap);
      writeStorage(STORAGE_KEYS.progress, nextMap);
      pushToast('Saved to Mistakes Pool for targeted review.', 'warning');

      if (userRef.current) {
        upsertQuestionProgressRemote(userRef.current.id, updated).catch(() => {});
      }
    },
    [pushToast]
  );

  const recordCompletedSession = useCallback((session: StudySessionRecord) => {
    setSessions((prev) => {
      const next = [session, ...prev].slice(0, 50);
      writeStorage(STORAGE_KEYS.sessions, next);
      return next;
    });
    if (userRef.current) {
      insertStudySessionRemote(userRef.current.id, session).catch(() => {});
    }
  }, []);

  const isTermSaved = useCallback(
    (term: string, subject: SubjectId) => {
      const key = normalizeTermKey(term, subject);
      return savedTerms.some((t) => t.termKey === key);
    },
    [savedTerms]
  );

  const toggleSaveTerm = useCallback(
    (termObj: GlossaryTerm, subject: SubjectId): boolean => {
      const termKey = normalizeTermKey(termObj.term, subject);
      const exists = savedTerms.some((t) => t.termKey === termKey);

      if (exists) {
        const next = savedTerms.filter((t) => t.termKey !== termKey);
        setSavedTerms(next);
        writeStorage(STORAGE_KEYS.terms, next);
        if (userRef.current) {
          deleteSavedTermRemote(userRef.current.id, termKey).catch(() => {});
        }
        return false;
      }

      const created: SavedTerm = {
        termKey,
        term: termObj.term,
        translationRu: termObj.translationRu,
        note: termObj.note,
        subject,
        savedAt: new Date().toISOString(),
      };
      const next = [created, ...savedTerms];
      setSavedTerms(next);
      writeStorage(STORAGE_KEYS.terms, next);
      pushToast(`"${termObj.term}" saved to My Glossary`, 'success');
      if (userRef.current) {
        upsertSavedTermRemote(userRef.current.id, created).catch(() => {});
      }
      return true;
    },
    [savedTerms, pushToast]
  );

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      settingsRef.current = next;
      writeStorage(STORAGE_KEYS.settings, next);
      if (userRef.current) {
        upsertProfileRemote(userRef.current.id, next, streakRef.current).catch(() => {});
      }
      return next;
    });
  }, []);

  const updateExamDate = useCallback((subject: SubjectId, isoDate: string) => {
    setSettings((prev) => {
      const next: UserSettings = {
        ...prev,
        examDates: {
          ...prev.examDates,
          [subject]: isoDate,
        },
      };
      settingsRef.current = next;
      writeStorage(STORAGE_KEYS.settings, next);
      if (userRef.current) {
        upsertProfileRemote(userRef.current.id, next, streakRef.current).catch(() => {});
      }
      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    updateSettings({ theme: settingsRef.current.theme === 'dark' ? 'light' : 'dark' });
  }, [updateSettings]);

  const resetLocalProgress = useCallback(() => {
    progressRef.current = {};
    setProgressMap({});
    setSessions([]);
    setStreak({ days: 0, lastStudyDate: null });
    writeStorage(STORAGE_KEYS.progress, {});
    writeStorage(STORAGE_KEYS.sessions, []);
    writeStorage(STORAGE_KEYS.streak, { days: 0, lastStudyDate: null });
    pushToast('Local progress cleared.', 'info');
  }, [pushToast]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setAuthLoading(true);
      try {
        const res = await signInWithEmail(email, password);
        if (res.user) {
          setUser(res.user);
          await syncWithCloud(res.user);
          pushToast('Signed in — cloud sync is active.', 'success');
        }
      } finally {
        setAuthLoading(false);
      }
    },
    [pushToast, syncWithCloud]
  );

  const signUp = useCallback(
    async (email: string, password: string) => {
      setAuthLoading(true);
      try {
        const res = await signUpWithEmail(email, password);
        if (res.user) {
          setUser(res.user);
          await syncWithCloud(res.user);
          pushToast('Account created! Check your email if verification is enabled.', 'success');
        }
      } finally {
        setAuthLoading(false);
      }
    },
    [pushToast, syncWithCloud]
  );

  const signOut = useCallback(async () => {
    await signOutUser();
    setUser(null);
    setSyncStatus('guest');
    pushToast('Signed out. Local Guest Mode is now active.', 'info');
  }, [pushToast]);

  const syncNow = useCallback(async () => {
    if (!userRef.current) return;
    await syncWithCloud(userRef.current);
    pushToast('Progress synced with Supabase.', 'success');
  }, [pushToast, syncWithCloud]);

  const connectSupabaseRuntime = useCallback(
    (url: string, anonKey: string) => {
      saveRuntimeSupabaseCredentials(url, anonKey);
      setCredRevision((r) => r + 1);
      pushToast('Supabase connection saved — you can now sign in.', 'success');
    },
    [pushToast]
  );

  const disconnectSupabaseRuntime = useCallback(() => {
    clearRuntimeSupabaseCredentials();
    setUser(null);
    setSyncStatus('guest');
    setCredRevision((r) => r + 1);
    pushToast('Local Supabase credentials removed.', 'info');
  }, [pushToast]);

  const startSession = useCallback((config: ActiveSessionConfig) => {
    setActiveSession(config);
  }, []);

  const exitSession = useCallback(() => {
    setActiveSession(null);
  }, []);

  const creds = useMemo(() => getSupabaseCredentials(), [credRevision]);

  const value: AppContextValue = {
    screen,
    setScreen,
    activeSession,
    startSession,
    exitSession,
    progressMap,
    sessions,
    savedTerms,
    settings,
    streak,
    recordAnswer,
    flagQuestionForMistakes,
    recordCompletedSession,
    toggleSaveTerm,
    isTermSaved,
    updateSettings,
    updateExamDate,
    toggleTheme,
    resetLocalProgress,
    user,
    syncStatus,
    supabaseConfigured: Boolean(creds.url && creds.anonKey),
    supabaseSource: creds.source,
    authLoading,
    signIn,
    signUp,
    signOut,
    syncNow,
    connectSupabaseRuntime,
    disconnectSupabaseRuntime,
    toasts,
    pushToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
