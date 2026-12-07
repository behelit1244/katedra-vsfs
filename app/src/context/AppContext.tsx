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
  upsertQuestionProgressBatchRemote,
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
  SavedActiveSession,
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
  activeSession: 'katedra_active_session_v1',
  theme: 'katedra_theme',
};

const VALID_SCREENS: AppScreen[] = [
  'dashboard',
  'course-private-law',
  'course-accounting',
  'course-economics',
  'mistakes',
  'glossary',
  'profile',
];

function parseHashScreen(): AppScreen | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  return VALID_SCREENS.includes(raw as AppScreen) ? (raw as AppScreen) : null;
}

const DEFAULT_SETTINGS: UserSettings = {
  theme: 'light',
  swapThreshold: 3,
  defaultSessionSize: 12,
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
  resumingSession: SavedActiveSession | null;
  savedSession: SavedActiveSession | null;
  startSession: (config: ActiveSessionConfig) => void;
  resumeSavedSession: () => void;
  discardSavedSession: () => void;
  saveActiveSessionSnapshot: (snapshot: SavedActiveSession | null) => void;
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
  resetSubjectProgress: (subject: SubjectId) => void;
  exportBackupJson: () => string;
  importBackupJson: (rawJson: string) => boolean;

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
  const [screen, setScreenRaw] = useState<AppScreen>(() => parseHashScreen() ?? 'dashboard');
  const [activeSession, setActiveSession] = useState<ActiveSessionConfig | null>(null);
  const [resumingSession, setResumingSession] = useState<SavedActiveSession | null>(null);
  const [savedSession, setSavedSession] = useState<SavedActiveSession | null>(() =>
    readStorage<SavedActiveSession | null>(STORAGE_KEYS.activeSession, null)
  );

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
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const activeSessionRef = useRef(activeSession);
  activeSessionRef.current = activeSession;
  const progressRef = useRef(progressMap);
  progressRef.current = progressMap;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const streakRef = useRef(streak);
  streakRef.current = streak;
  const userRef = useRef(user);
  userRef.current = user;

  // Sync browser Back / mobile edge-swipe with app screens & Study Cockpit
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.location.hash) {
      window.history.replaceState({ screen: screenRef.current }, '', `#${screenRef.current}`);
    }
    const onPopState = () => {
      if (activeSessionRef.current) {
        setActiveSession(null);
        setResumingSession(null);
        const fallback = parseHashScreen() ?? screenRef.current;
        setScreenRaw(fallback);
        return;
      }
      const next = parseHashScreen();
      if (next) {
        setScreenRaw(next);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const setScreen = useCallback((nextScreen: AppScreen) => {
    setScreenRaw(nextScreen);
    if (typeof window !== 'undefined' && window.location.hash !== `#${nextScreen}`) {
      window.history.pushState({ screen: nextScreen }, '', `#${nextScreen}`);
    }
  }, []);

  const saveActiveSessionSnapshot = useCallback((snapshot: SavedActiveSession | null) => {
    setSavedSession(snapshot);
    try {
      if (snapshot) {
        localStorage.setItem(STORAGE_KEYS.activeSession, JSON.stringify(snapshot));
      } else {
        localStorage.removeItem(STORAGE_KEYS.activeSession);
      }
    } catch {
      // ignore quota errors
    }
  }, []);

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

        // Merge progress preserving max counts across offline devices + latest state
        const mergedProgress: Record<string, QuestionProgress> = { ...progressRef.current };
        for (const [qid, remoteProg] of Object.entries(remote.progressMap)) {
          const localProg = mergedProgress[qid];
          if (!localProg) {
            mergedProgress[qid] = remoteProg;
          } else {
            const remoteNewer =
              Date.parse(remoteProg.lastAnsweredAt) >= Date.parse(localProg.lastAnsweredAt);
            const latest = remoteNewer ? remoteProg : localProg;
            const maxCorrect = Math.max(localProg.correctCount, remoteProg.correctCount);
            const maxWrong = Math.max(localProg.wrongCount, remoteProg.wrongCount);
            mergedProgress[qid] = {
              ...latest,
              correctCount: maxCorrect,
              wrongCount: maxWrong,
              isRetired: Boolean(
                localProg.isRetired ||
                  remoteProg.isRetired ||
                  maxCorrect >= settingsRef.current.swapThreshold
              ),
            };
          }
        }
        progressRef.current = mergedProgress;
        setProgressMap(mergedProgress);
        writeStorage(STORAGE_KEYS.progress, mergedProgress);

        // Push any local-only or newer progress back to cloud in a single batch upsert
        const dirtyProgress: QuestionProgress[] = [];
        for (const [qid, localProg] of Object.entries(mergedProgress)) {
          const remoteProg = remote.progressMap[qid];
          if (
            !remoteProg ||
            Date.parse(localProg.lastAnsweredAt) > Date.parse(remoteProg.lastAnsweredAt)
          ) {
            dirtyProgress.push(localProg);
          }
        }
        if (dirtyProgress.length > 0) {
          await upsertQuestionProgressBatchRemote(activeUser.id, dirtyProgress);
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

  const recordCompletedSession = useCallback(
    (session: StudySessionRecord) => {
      saveActiveSessionSnapshot(null);
      setSessions((prev) => {
        const next = [session, ...prev].slice(0, 50);
        writeStorage(STORAGE_KEYS.sessions, next);
        return next;
      });
      if (userRef.current) {
        insertStudySessionRemote(userRef.current.id, session).catch(() => {});
      }
    },
    [saveActiveSessionSnapshot]
  );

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
    saveActiveSessionSnapshot(null);
    writeStorage(STORAGE_KEYS.progress, {});
    writeStorage(STORAGE_KEYS.sessions, []);
    writeStorage(STORAGE_KEYS.streak, { days: 0, lastStudyDate: null });
    pushToast('All local progress cleared.', 'info');
  }, [pushToast, saveActiveSessionSnapshot]);

  const resetSubjectProgress = useCallback(
    (subject: SubjectId) => {
      const nextMap: Record<string, QuestionProgress> = {};
      for (const [qid, prog] of Object.entries(progressRef.current)) {
        if (prog.subject !== subject) {
          nextMap[qid] = prog;
        }
      }
      progressRef.current = nextMap;
      setProgressMap(nextMap);
      writeStorage(STORAGE_KEYS.progress, nextMap);

      setSessions((prev) => {
        const filtered = prev.filter((s) => s.subject !== subject);
        writeStorage(STORAGE_KEYS.sessions, filtered);
        return filtered;
      });

      if (savedSession?.config.subject === subject) {
        saveActiveSessionSnapshot(null);
      }
      pushToast(`Local progress for ${subject} cleared.`, 'info');
    },
    [pushToast, saveActiveSessionSnapshot, savedSession]
  );

  const exportBackupJson = useCallback((): string => {
    const payload = {
      app: 'katedra-vsfs-prep',
      version: 1,
      exportedAt: new Date().toISOString(),
      progressMap: progressRef.current,
      sessions: readStorage<StudySessionRecord[]>(STORAGE_KEYS.sessions, []),
      savedTerms: readStorage<SavedTerm[]>(STORAGE_KEYS.terms, []),
      settings: settingsRef.current,
      streak: streakRef.current,
    };
    return JSON.stringify(payload, null, 2);
  }, []);

  const importBackupJson = useCallback(
    (rawJson: string): boolean => {
      try {
        const parsed = JSON.parse(rawJson);
        if (!parsed || typeof parsed !== 'object' || !parsed.progressMap) {
          pushToast('Invalid backup file format.', 'warning');
          return false;
        }
        const importedProgress = parsed.progressMap as Record<string, QuestionProgress>;
        progressRef.current = importedProgress;
        setProgressMap(importedProgress);
        writeStorage(STORAGE_KEYS.progress, importedProgress);

        if (Array.isArray(parsed.sessions)) {
          setSessions(parsed.sessions);
          writeStorage(STORAGE_KEYS.sessions, parsed.sessions);
        }
        if (Array.isArray(parsed.savedTerms)) {
          setSavedTerms(parsed.savedTerms);
          writeStorage(STORAGE_KEYS.terms, parsed.savedTerms);
        }
        if (parsed.settings && typeof parsed.settings === 'object') {
          const nextSettings: UserSettings = {
            ...DEFAULT_SETTINGS,
            ...parsed.settings,
            examDates: {
              ...DEFAULT_SETTINGS.examDates,
              ...(parsed.settings.examDates || {}),
            },
          };
          settingsRef.current = nextSettings;
          setSettings(nextSettings);
          writeStorage(STORAGE_KEYS.settings, nextSettings);
        }
        if (parsed.streak && typeof parsed.streak === 'object') {
          streakRef.current = parsed.streak;
          setStreak(parsed.streak);
          writeStorage(STORAGE_KEYS.streak, parsed.streak);
        }
        pushToast('Backup restored successfully!', 'success');
        return true;
      } catch {
        pushToast('Could not parse JSON backup file.', 'warning');
        return false;
      }
    },
    [pushToast]
  );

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
    setResumingSession(null);
    setActiveSession({
      ...config,
      sessionSize: config.sessionSize ?? settingsRef.current.defaultSessionSize,
    });
    if (typeof window !== 'undefined' && window.location.hash !== '#study') {
      window.history.pushState({ screen: screenRef.current, study: true }, '', '#study');
    }
  }, []);

  const resumeSavedSession = useCallback(() => {
    const snap = readStorage<SavedActiveSession | null>(STORAGE_KEYS.activeSession, null);
    if (!snap) return;
    setResumingSession(snap);
    setActiveSession(snap.config);
    if (typeof window !== 'undefined' && window.location.hash !== '#study') {
      window.history.pushState({ screen: screenRef.current, study: true }, '', '#study');
    }
  }, []);

  const discardSavedSession = useCallback(() => {
    saveActiveSessionSnapshot(null);
  }, [saveActiveSessionSnapshot]);

  const exitSession = useCallback(() => {
    setActiveSession(null);
    setResumingSession(null);
    if (typeof window !== 'undefined') {
      window.history.replaceState({ screen: screenRef.current }, '', `#${screenRef.current}`);
    }
  }, []);

  const creds = useMemo(() => getSupabaseCredentials(), [credRevision]);

  const value: AppContextValue = {
    screen,
    setScreen,
    activeSession,
    resumingSession,
    savedSession,
    startSession,
    resumeSavedSession,
    discardSavedSession,
    saveActiveSessionSnapshot,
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
    resetSubjectProgress,
    exportBackupJson,
    importBackupJson,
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
