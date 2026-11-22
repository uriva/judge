"use client";

const CASES_STORAGE_KEY = "judge_my_case_ids";
const CASE_CONVERSATIONS_STORAGE_KEY = "judge_case_conversations";

export function getLocalCaseIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CASES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalCaseId(caseId: string): void {
  if (typeof window === "undefined" || !caseId) return;
  try {
    const existing = getLocalCaseIds();
    if (!existing.includes(caseId)) {
      localStorage.setItem(
        CASES_STORAGE_KEY,
        JSON.stringify([caseId, ...existing].slice(0, 50))
      );
    }
  } catch {
    // ignore storage errors
  }
}

function readConversationMap(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CASE_CONVERSATIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function convKey(caseId: string, publicSignKey: string): string {
  return `${caseId}:${publicSignKey.slice(-24)}`;
}

export function getLocalCaseConversation(
  caseId: string,
  publicSignKey: string
): string | null {
  if (!caseId || !publicSignKey) return null;
  const map = readConversationMap();
  return map[convKey(caseId, publicSignKey)] || null;
}

export function saveLocalCaseConversation(
  caseId: string,
  publicSignKey: string,
  conversationId: string
): void {
  if (typeof window === "undefined" || !caseId || !publicSignKey || !conversationId) {
    return;
  }
  try {
    const map = readConversationMap();
    map[convKey(caseId, publicSignKey)] = conversationId;
    const entries = Object.entries(map).slice(-100);
    localStorage.setItem(
      CASE_CONVERSATIONS_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(entries))
    );
  } catch {
    // ignore storage errors
  }
}
