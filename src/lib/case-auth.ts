export type CaseAccessRole = "owner" | "participant" | null;

export interface CaseAuthHashes {
  ownerTokenHash: string | null;
  appealTokenHash: string | null;
}

export function generateCaseToken(): string {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function hashCaseToken(token: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token)
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  const len = Math.max(ab.length, bb.length);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < len; i++) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}

export function extractCaseToken(req: Request): string | null {
  const auth = req.headers.get("authorization") ?? "";
  const match = auth.match(/^Bearer\s+(.+)$/i);
  if (match?.[1]?.trim()) return match[1].trim();
  const headerToken = req.headers.get("x-case-token")?.trim();
  return headerToken || null;
}

export async function verifyCaseToken(
  token: string | null | undefined,
  hashes: CaseAuthHashes | null
): Promise<CaseAccessRole> {
  if (!token || !hashes) return null;
  const trimmed = token.trim();
  if (!trimmed) return null;
  const candidateHash = await hashCaseToken(trimmed);
  if (
    hashes.ownerTokenHash &&
    constantTimeEqual(candidateHash, hashes.ownerTokenHash)
  ) {
    return "owner";
  }
  if (
    hashes.appealTokenHash &&
    constantTimeEqual(candidateHash, hashes.appealTokenHash)
  ) {
    return "participant";
  }
  return null;
}
