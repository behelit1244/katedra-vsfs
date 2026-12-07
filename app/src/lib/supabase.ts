import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import {
  QuestionProgress,
  SavedTerm,
  StudySessionRecord,
  StudyStreak,
  SubjectId,
  UserSettings,
} from '../types';

const RUNTIME_URL_KEY = 'katedra_supabase_url';
const RUNTIME_ANON_KEY = 'katedra_supabase_anon_key';

export interface SupabaseCredentials {
  url: string;
  anonKey: string;
  source: 'env' | 'local' | 'none';
}

export function getSupabaseCredentials(): SupabaseCredentials {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';
  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey, source: 'env' };
  }
  try {
    const localUrl = localStorage.getItem(RUNTIME_URL_KEY)?.trim() || '';
    const localKey = localStorage.getItem(RUNTIME_ANON_KEY)?.trim() || '';
    if (localUrl && localKey) {
      return { url: localUrl, anonKey: localKey, source: 'local' };
    }
  } catch {
    // ignore storage errors
  }
  return { url: '', anonKey: '', source: 'none' };
}

export function saveRuntimeSupabaseCredentials(url: string, anonKey: string): void {
  try {
    localStorage.setItem(RUNTIME_URL_KEY, url.trim());
    localStorage.setItem(RUNTIME_ANON_KEY, anonKey.trim());
  } catch {
    // ignore
  }
  cachedClient = null;
}

export function clearRuntimeSupabaseCredentials(): void {
  try {
    localStorage.removeItem(RUNTIME_URL_KEY);
    localStorage.removeItem(RUNTIME_ANON_KEY);
  } catch {
    // ignore
  }
  cachedClient = null;
}

let cachedClient: SupabaseClient | null = null;
let cachedCredKey = '';

export function getSupabaseClient(): SupabaseClient | null {
  const creds = getSupabaseCredentials();
  if (!creds.url || !creds.anonKey) return null;
  const key = `${creds.url}::${creds.anonKey}`;
  if (cachedClient && cachedCredKey === key) return cachedClient;

  cachedClient = createClient(creds.url, creds.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
  cachedCredKey = key;
  return cachedClient;
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseClient() !== null;
}

export async function getCurrentUser(): Promise<User | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session?.user ?? null;
}

export async function signInWithEmail(email: string, password: string) {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not connected.');
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signUpWithEmail(email: string, password: string) {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not connected.');
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw error;
  return data;
}

export async function signOutUser() {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

// ============================================================================
// Database Mapping & Immediate Upserts
// ============================================================================

export async function upsertQuestionProgressRemote(
  userId: string,
  progress: QuestionProgress
): Promise<void> {
  await upsertQuestionProgressBatchRemote(userId, [progress]);
}

export async function upsertQuestionProgressBatchRemote(
  userId: string,
  items: QuestionProgress[]
): Promise<void> {
  if (items.length === 0) return;
  const client = getSupabaseClient();
  if (!client) return;

  const rows = items.map((progress) => ({
    user_id: userId,
    question_id: progress.questionId,
    concept_id: progress.conceptId,
    subject: progress.subject,
    topic_number: progress.topicNumber,
    variant_index: progress.variantIndex,
    correct_count: progress.correctCount,
    wrong_count: progress.wrongCount,
    consecutive_correct: progress.consecutiveCorrect,
    in_mistake_pool: progress.inMistakePool,
    mistake_clear_streak: progress.mistakeClearStreak,
    last_confidence: progress.lastConfidence ?? null,
    high_confidence_error: progress.highConfidenceError,
    is_retired: progress.isRetired,
    next_review_at: progress.nextReviewAt ?? null,
    last_answered_at: progress.lastAnsweredAt,
  }));

  await client.from('question_progress').upsert(rows, { onConflict: 'user_id,question_id' });
}

export async function upsertProfileRemote(
  userId: string,
  settings: UserSettings,
  streak: StudyStreak
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  await client.from('profiles').upsert(
    {
      id: userId,
      display_name: settings.displayName,
      theme: settings.theme,
      swap_threshold: settings.swapThreshold,
      exam_dates: settings.examDates,
      streak_days: streak.days,
      last_study_date: streak.lastStudyDate,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
}

export async function insertStudySessionRemote(
  userId: string,
  session: StudySessionRecord
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  await client.from('study_sessions').upsert(
    {
      id: session.id,
      user_id: userId,
      subject: session.subject,
      mode: session.mode,
      total_questions: session.totalQuestions,
      correct_answers: session.correctAnswers,
      high_confidence_errors: session.highConfidenceErrors,
      predicted_grade: session.predictedGrade ?? null,
      duration_seconds: session.durationSeconds,
      completed_at: session.completedAt,
    },
    { onConflict: 'id' }
  );
}

export async function upsertSavedTermRemote(userId: string, term: SavedTerm): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  await client.from('saved_terms').upsert(
    {
      user_id: userId,
      term_key: term.termKey,
      term: term.term,
      translation_ru: term.translationRu,
      note: term.note ?? null,
      subject: term.subject,
      saved_at: term.savedAt,
    },
    { onConflict: 'user_id,term_key' }
  );
}

export async function deleteSavedTermRemote(userId: string, termKey: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  await client.from('saved_terms').delete().eq('user_id', userId).eq('term_key', termKey);
}

export interface RemoteHydrationPayload {
  progressMap: Record<string, QuestionProgress>;
  sessions: StudySessionRecord[];
  savedTerms: SavedTerm[];
  profileSettings?: Partial<UserSettings>;
  streak?: StudyStreak;
}

export async function fetchAllRemoteData(userId: string): Promise<RemoteHydrationPayload> {
  const client = getSupabaseClient();
  if (!client) {
    return { progressMap: {}, sessions: [], savedTerms: [] };
  }

  const [profileRes, progressRes, sessionsRes, termsRes] = await Promise.all([
    client.from('profiles').select('*').eq('id', userId).maybeSingle(),
    client.from('question_progress').select('*').eq('user_id', userId),
    client
      .from('study_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('completed_at', { ascending: false })
      .limit(50),
    client.from('saved_terms').select('*').eq('user_id', userId),
  ]);

  const progressMap: Record<string, QuestionProgress> = {};
  for (const row of progressRes.data ?? []) {
    progressMap[row.question_id] = {
      questionId: row.question_id,
      conceptId: row.concept_id,
      subject: row.subject as SubjectId,
      topicNumber: row.topic_number,
      variantIndex: (row.variant_index as 1 | 2 | 3) || 1,
      correctCount: row.correct_count,
      wrongCount: row.wrong_count,
      consecutiveCorrect: row.consecutive_correct,
      inMistakePool: row.in_mistake_pool,
      mistakeClearStreak: row.mistake_clear_streak,
      lastConfidence: row.last_confidence ?? undefined,
      highConfidenceError: row.high_confidence_error,
      isRetired: row.is_retired,
      nextReviewAt: row.next_review_at ?? undefined,
      lastAnsweredAt: row.last_answered_at,
    };
  }

  const sessions: StudySessionRecord[] = (sessionsRes.data ?? []).map((row) => ({
    id: row.id,
    subject: row.subject,
    mode: row.mode,
    totalQuestions: row.total_questions,
    correctAnswers: row.correct_answers,
    highConfidenceErrors: row.high_confidence_errors,
    predictedGrade: row.predicted_grade ?? undefined,
    durationSeconds: row.duration_seconds,
    completedAt: row.completed_at,
  }));

  const savedTerms: SavedTerm[] = (termsRes.data ?? []).map((row) => ({
    termKey: row.term_key,
    term: row.term,
    translationRu: row.translation_ru,
    note: row.note ?? undefined,
    subject: row.subject as SubjectId,
    savedAt: row.saved_at,
  }));

  const profileRow = profileRes.data;
  const profileSettings: Partial<UserSettings> | undefined = profileRow
    ? {
        displayName: profileRow.display_name ?? '',
        theme: profileRow.theme === 'dark' ? 'dark' : 'light',
        swapThreshold: Number(profileRow.swap_threshold) || 3,
        examDates: profileRow.exam_dates || undefined,
      }
    : undefined;

  const streak: StudyStreak | undefined = profileRow
    ? {
        days: Number(profileRow.streak_days) || 0,
        lastStudyDate: profileRow.last_study_date ?? null,
      }
    : undefined;

  return { progressMap, sessions, savedTerms, profileSettings, streak };
}
