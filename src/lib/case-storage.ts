"use client";

const CASES_STORAGE_KEY = "judge_my_case_ids";
const CASE_TOKENS_STORAGE_KEY = "judge_case_tokens";
const CASE_APPEAL_TOKENS_STORAGE_KEY = "judge_case_appeal_tokens";
const CASE_CONVERSATIONS_STORAGE_KEY = "judge_case_conversations";
const MAX_STORED_CASES = 50;
const MAX_STORED_CONVERSATIONS = 100;
const CONV_KEY_SUFFIX_LEN = 24;

const readStorageJson = <T>(key: string, guard: (value: unknown) => value is T, fallback: T): T => {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return guard(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
};

const writeStorageJson = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

const isStringArray = (value: unknown): value is string[] => Array.isArray(value);

const isRecord = (value: unknown): value is Record<string, string> =>
  Boolean(value) && typeof value === "object";

const convKey = (caseId: string, publicSignKey: string): string =>
  `${caseId}:${publicSignKey.slice(-CONV_KEY_SUFFIX_LEN)}`;

const readConversationMap = (): Record<string, string> =>
  readStorageJson(CASE_CONVERSATIONS_STORAGE_KEY, isRecord, {});

export const getLocalCaseIds = (): string[] =>
  readStorageJson(CASES_STORAGE_KEY, isStringArray, []);

export const saveLocalCaseId = (caseId: string): void => {
  if (typeof window === "undefined" || !caseId) return;
  const existing = getLocalCaseIds();
  if (existing.includes(caseId)) return;
  writeStorageJson(CASES_STORAGE_KEY, [caseId, ...existing].slice(0, MAX_STORED_CASES));
};

export const getLocalCaseTokens = (): Record<string, string> =>
  readStorageJson(CASE_TOKENS_STORAGE_KEY, isRecord, {});

export const getLocalCaseToken = (caseId: string): string | null =>
  caseId ? getLocalCaseTokens()[caseId] || null : null;

export const saveLocalCaseToken = (caseId: string, token: string): void => {
  if (typeof window === "undefined" || !caseId || !token) return;
  const updated = { ...getLocalCaseTokens(), [caseId]: token };
  writeStorageJson(
    CASE_TOKENS_STORAGE_KEY,
    Object.fromEntries(Object.entries(updated).slice(-MAX_STORED_CONVERSATIONS)),
  );
};

export const getLocalCaseAppealToken = (caseId: string): string | null =>
  caseId
    ? readStorageJson(CASE_APPEAL_TOKENS_STORAGE_KEY, isRecord, {})[caseId] || null
    : null;

export const saveLocalCaseAppealToken = (caseId: string, token: string): void => {
  if (typeof window === "undefined" || !caseId || !token) return;
  const existing = readStorageJson(CASE_APPEAL_TOKENS_STORAGE_KEY, isRecord, {});
  const updated = { ...existing, [caseId]: token };
  writeStorageJson(
    CASE_APPEAL_TOKENS_STORAGE_KEY,
    Object.fromEntries(Object.entries(updated).slice(-MAX_STORED_CONVERSATIONS)),
  );
};

export const getLocalCaseConversation = (caseId: string, publicSignKey: string): string | null =>
  caseId && publicSignKey ? readConversationMap()[convKey(caseId, publicSignKey)] || null : null;

export const saveLocalCaseConversation = (
  caseId: string,
  publicSignKey: string,
  conversationId: string,
): void => {
  if (typeof window === "undefined" || !caseId || !publicSignKey || !conversationId) return;
  const updated = { ...readConversationMap(), [convKey(caseId, publicSignKey)]: conversationId };
  writeStorageJson(
    CASE_CONVERSATIONS_STORAGE_KEY,
    Object.fromEntries(Object.entries(updated).slice(-MAX_STORED_CONVERSATIONS)),
  );
};
