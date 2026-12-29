import { parseWhatsAppCorrespondence, type ParsedChatMessage } from "./whatsapp-parser";

export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: Record<string, unknown>;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
  exec(query: string): Promise<unknown>;
}

const globalForD1 = globalThis as unknown as {
  judgeD1?: D1Database;
  judgeSeeded?: Promise<void>;
};

export function setD1Database(db: D1Database): void {
  globalForD1.judgeD1 = db;
}

export function getD1Database(): D1Database {
  if (!globalForD1.judgeD1) {
    throw new Error("Cloudflare D1 database binding (DB) is not initialized");
  }
  return globalForD1.judgeD1;
}

export interface CaseFindingRow {
  id: string;
  caseId: string;
  findingType:
    | "admission"
    | "contradiction"
    | "receipt"
    | "etiquette_breach"
    | "mitigating_factor"
    | "visual_evidence";
  attributedTo: string;
  statement: string;
  quoteOrProof?: string;
  impact: "damning" | "significant" | "minor" | "exonerating";
  createdAt: number;
}

export interface CaseResearchRow {
  id: string;
  caseId: string;
  query: string;
  factSummary: string;
  sourceTitle?: string;
  sourceUrl?: string;
  createdAt: number;
}

export interface CaseExhibitRow {
  id: string;
  caseId: string;
  exhibitLabel: string;
  submittedBy: string;
  partySide: string;
  kind: "whatsapp_log" | "image" | "appeal" | "receipt";
  title: string;
  content?: string;
  imageUrl?: string;
  createdAt: number;
}

export interface CaseParticipantRow {
  id: string;
  caseId: string;
  name: string;
  role: "Petitioner" | "Respondent" | "Observer";
  publicSignKey?: string;
  joinedAt: number;
}

export interface CaseRecord {
  id: string;
  caseNumber: string;
  title: string;
  summary: string;
  category: string;
  judgePersona: "supreme" | "small_claims" | "relationship" | "roast";
  rawCorrespondence?: string;
  parsedMessages: ParsedChatMessage[];
  partyAName: string;
  partyBName: string;
  submitterRole: string;
  imageDataUrl?: string;
  imageCaption?: string;
  status:
    | "deliberating"
    | "cross_examination"
    | "verdict_issued"
    | "appealed"
    | "final_verdict";
  conversationId?: string;
  appealCode: string;
  isPublic: boolean;
  partyAIsRight?: boolean;
  verdictWinner?: string;
  verdictHeadline?: string;
  verdictReasoning?: string;
  orderedRemedy?: string;
  goldenQuote?: string;
  verdictIssuedAt?: number;
  createdAt: number;
  updatedAt: number;
  findings: CaseFindingRow[];
  research: CaseResearchRow[];
  exhibits: CaseExhibitRow[];
  participants: CaseParticipantRow[];
}

export function getVerdictSides(caseData: CaseRecord): {
  winner: string;
  loser: string;
  partyAIsRight: boolean;
} | null {
  if (!caseData.verdictHeadline && caseData.partyAIsRight === undefined) {
    return null;
  }
  const partyAIsRight =
    caseData.partyAIsRight !== undefined
      ? caseData.partyAIsRight
      : caseData.verdictWinner?.toLowerCase() ===
        caseData.partyAName.toLowerCase();
  return {
    partyAIsRight,
    winner: partyAIsRight ? caseData.partyAName : caseData.partyBName,
    loser: partyAIsRight ? caseData.partyBName : caseData.partyAName,
  };
}

async function seedInitialCases(db: D1Database): Promise<void> {
  const now = Date.now();
  const seeds = [
    {
      id: "seed-case-airbnb-lisbon",
      caseNumber: "CASE-2026-1042",
      title: "The Lisbon Villa Bailout vs. The Sock-Eating Dog",
      summary:
        "Omer committed to a non-refundable $450/person Airbnb share in Lisbon on WhatsApp, then cancelled 48 hours before departure and refused to pay because 'he isn't sleeping in the bed.'",
      category: "whatsapp",
      judgePersona: "supreme",
      partyAName: "Dan",
      partyBName: "Omer",
      submitterRole: "Dan",
      rawCorrespondence: `[10/02/26, 18:10] Omer: Book the 3-bedroom villa in Lisbon! I'm 100% in, $450 each for the 4 nights is a steal.
[10/02/26, 18:14] Dan: Booking now! Just heads up it's strict non-refundable once booked.
[10/02/26, 18:15] Omer: Send it 🔥
[10/15/26, 09:30] Omer: Bro bad news... my dog just ate a sock and needs observation at the vet, plus work is crazy this week. I can't fly out Thursday.
[10/15/26, 09:33] Dan: Oh no hope Rocco is okay! Regarding the Airbnb, since it's non-refundable can you still transfer your $450 share?
[10/15/26, 09:36] Omer: Wait why would I pay $450 for a bed I'm not sleeping in?? You guys still get the whole villa and now you each get a bigger room.`,
      status: "verdict_issued",
      appealCode: "LISBON",
      partyAIsRight: true,
      verdictWinner: "Dan",
      verdictHeadline:
        "'Send it 🔥' is a binding contract in every group chat jurisdiction on Earth.",
      verdictReasoning:
        "Dan is right and Omer is wrong. The evidentiary record is unambiguous: at 18:14 on October 2, Dan explicitly disclosed the strict non-refundable policy prior to purchase, and at 18:15 Omer replied 'Send it 🔥'—constituting informed, enthusiastic assent. Dan booked a 3-bedroom property specifically in reliance on Omer's commitment. While the Court extends sympathy to Rocco the dog, a unilateral personal emergency (padded with 'work is crazy') does not shift a sunk cost onto friends who cannot recover the booking fee. Framing an extra $225 bill per friend as an 'upgrade to a bigger room' only compounds the breach.",
      orderedRemedy:
        "Omer is ordered to transfer the full $450.00 to Dan within 24 hours. If the group finds a last-minute replacement traveler for Omer's room, Omer is entitled to a pro-rata rebate.",
      goldenQuote:
        "Wait why would I pay $450 for a bed I'm not sleeping in?? You guys still get the whole villa and now you each get a bigger room.",
      findings: [
        {
          id: "seed-finding-lisbon-1",
          findingType: "admission",
          attributedTo: "Omer",
          statement:
            "Omer explicitly authorized a non-refundable booking after being warned of the cancellation terms.",
          quoteOrProof: "[10/02/26, 18:15] Omer: Send it 🔥",
          impact: "damning",
        },
        {
          id: "seed-finding-lisbon-2",
          findingType: "etiquette_breach",
          attributedTo: "Omer",
          statement:
            "Attempted to reframe sticking friends with a $450 sunk cost as a 'luxury upgrade' to a bigger room.",
          quoteOrProof: "now you each get a bigger room",
          impact: "significant",
        },
      ],
      research: [
        {
          id: "seed-research-lisbon-1",
          query: "group travel etiquette non refundable airbnb cancellation who pays",
          factSummary:
            "Standard group travel precedent and small-claims promissory estoppel hold that once a participant agrees to a non-refundable lodging split, their share remains owed upon cancellation unless a replacement occupant is secured.",
          sourceTitle: "Group Trip Financial Etiquette & Promissory Estoppel",
          sourceUrl: "https://www.law.cornell.edu/wex/promissory_estoppel",
        },
      ],
    },
    {
      id: "seed-case-birthday-salad",
      caseNumber: "CASE-2026-1089",
      title: "The $840 Birthday Dinner Equal-Split Ambush",
      summary:
        "Maya ordered a $22 Caesar salad and tap water at a birthday dinner before leaving early for work. Liam ordered table pitchers of spicy margaritas and truffle ribeyes, then demanded $120 from everyone.",
      category: "money",
      judgePersona: "small_claims",
      partyAName: "Maya",
      partyBName: "Liam",
      submitterRole: "Maya",
      rawCorrespondence: `[10/17/26, 11:42 PM] Liam: Hey everyone!! Total for Chloe's birthday dinner came out to $840 with tip, so that's $120 each for the 7 of us. Venmo me @liam-chen!
[10/17/26, 11:44 PM] Maya: Wait Liam I don't drink alcohol and I literally only ordered the $22 Caesar salad and tap water because I had to leave early for my shift
[10/17/26, 11:45 PM] Liam: Maya it's a birthday dinner, we always split evenly. We ordered 3 pitchers of spicy margaritas and truffle ribeyes for the table
[10/17/26, 11:46 PM] Maya: Nobody asked me if I wanted table ribeyes!! I didn't touch them or the margaritas. I'm happy to chip in $15 toward Chloe's meal + $28 for my salad & tax/tip ($43 total), not $120!
[10/17/26, 11:48 PM] Liam: Honestly doing itemized math at a birthday dinner is super tacky. You knew it was a nice spot when you came.`,
      status: "verdict_issued",
      appealCode: "SALAD7",
      partyAIsRight: true,
      verdictWinner: "Maya",
      verdictHeadline:
        "You cannot subsidize your truffle ribeye habit on the back of a sober shift-worker's Caesar salad.",
      verdictReasoning:
        "Maya is right and Liam is wrong. Equal splitting is a social convenience for roughly comparable consumption—not a blank check for high-rollers to socialize three pitchers of spicy margaritas and shared truffle ribeyes across a non-drinker who left early for work. Maya didn't try to dodge the birthday guest's tab either: she proactively offered $28 for her $22 salad (covering 27% tax & tip) plus $15 toward Chloe's meal ($43 total). Weaponizing 'birthday etiquette' to extract an extra $77 alcohol-and-steak subsidy from a friend is the actual breach of dining decorum.",
      orderedRemedy:
        "Maya's $43.00 payment is ruled FULL AND FINAL SATISFACTION of her debt. The remaining $797.00 shall be divided among the 6 ribeye-and-margarita consumers ($132.83 each).",
      goldenQuote:
        "Honestly doing itemized math at a birthday dinner is super tacky. You knew it was a nice spot when you came.",
      findings: [
        {
          id: "seed-finding-salad-1",
          findingType: "receipt",
          attributedTo: "Maya",
          statement:
            "Maya consumed $22 of food, zero alcohol, and contributed $15 toward the birthday guest of honor ($43 total).",
          quoteOrProof:
            "I'm happy to chip in $15 toward Chloe's meal + $28 for my salad & tax/tip ($43 total)",
          impact: "exonerating",
        },
        {
          id: "seed-finding-salad-2",
          findingType: "contradiction",
          attributedTo: "Liam",
          statement:
            "Liam unilaterally ordered 'table' ribeyes and 3 margarita pitchers without table-wide consent, then weaponized 'birthday etiquette' to force a 445% markup on Maya.",
          quoteOrProof:
            "We ordered 3 pitchers of spicy margaritas and truffle ribeyes for the table",
          impact: "damning",
        },
      ],
      research: [],
    },
  ];

  const statements: D1PreparedStatement[] = [];
  for (const s of seeds) {
    const parsed = parseWhatsAppCorrespondence(s.rawCorrespondence);
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO cases (
            id, case_number, title, summary, category, judge_persona,
            raw_correspondence, parsed_messages, party_a_name, party_b_name,
            submitter_role, status, appeal_code, is_public,
            party_a_is_right, verdict_winner, verdict_headline,
            verdict_reasoning, ordered_remedy, golden_quote, verdict_issued_at,
            created_at, updated_at
          ) VALUES (
            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?
          )`
        )
        .bind(
          s.id,
          s.caseNumber,
          s.title,
          s.summary,
          s.category,
          s.judgePersona,
          s.rawCorrespondence,
          JSON.stringify(parsed.messages),
          s.partyAName,
          s.partyBName,
          s.submitterRole,
          s.status,
          s.appealCode,
          s.partyAIsRight ? 1 : 0,
          s.verdictWinner,
          s.verdictHeadline,
          s.verdictReasoning,
          s.orderedRemedy,
          s.goldenQuote,
          now - 3600_000,
          now - 7200_000,
          now - 3600_000
        )
    );

    for (const f of s.findings) {
      statements.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO case_findings (id, case_id, finding_type, attributed_to, statement, quote_or_proof, impact, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            f.id,
            s.id,
            f.findingType,
            f.attributedTo,
            f.statement,
            f.quoteOrProof,
            f.impact,
            now - 5000_000
          )
      );
    }

    for (const r of s.research) {
      statements.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO case_research (id, case_id, query, fact_summary, source_title, source_url, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            r.id,
            s.id,
            r.query,
            r.factSummary,
            r.sourceTitle,
            r.sourceUrl,
            now - 4500_000
          )
      );
    }
  }

  await db.batch(statements);
}

async function ensureAuthColumns(db: D1Database): Promise<void> {
  try {
    const info = await db.prepare(`PRAGMA table_info(cases)`).all<{ name?: string }>();
    const cols = new Set((info.results || []).map((r) => String(r.name || "")));
    if (!cols.has("owner_token_hash")) {
      await db.prepare(`ALTER TABLE cases ADD COLUMN owner_token_hash TEXT`).run();
    }
    if (!cols.has("appeal_token_hash")) {
      await db.prepare(`ALTER TABLE cases ADD COLUMN appeal_token_hash TEXT`).run();
    }
  } catch {
    // Ignore if already migrated or PRAGMA unavailable in mock DBs
  }
}

async function initSeedIfEmpty(db: D1Database): Promise<void> {
  await ensureAuthColumns(db);
  const row = await db.prepare(`SELECT COUNT(*) AS cnt FROM cases`).first<{ cnt: number }>();
  if (Number(row?.cnt ?? 0) === 0) {
    await seedInitialCases(db);
  }
}

export async function ensureDb(): Promise<D1Database> {
  const db = getD1Database();
  if (!globalForD1.judgeSeeded) {
    globalForD1.judgeSeeded = initSeedIfEmpty(db).catch((err) => {
      globalForD1.judgeSeeded = undefined;
      throw err;
    });
  }
  await globalForD1.judgeSeeded;
  return db;
}

function parseParsedMessages(raw: unknown): ParsedChatMessage[] {
  if (Array.isArray(raw)) return raw as ParsedChatMessage[];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as ParsedChatMessage[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function mapCaseRow(
  row: Record<string, any>,
  findings: CaseFindingRow[] = [],
  research: CaseResearchRow[] = [],
  exhibits: CaseExhibitRow[] = [],
  participants: CaseParticipantRow[] = []
): CaseRecord {
  const partyAIsRight =
    row.party_a_is_right !== null && row.party_a_is_right !== undefined
      ? Boolean(row.party_a_is_right)
      : row.verdict_winner
      ? String(row.verdict_winner).toLowerCase() ===
        String(row.party_a_name).toLowerCase()
      : undefined;

  return {
    id: row.id,
    caseNumber: row.case_number,
    title: row.title,
    summary: row.summary,
    category: row.category,
    judgePersona: row.judge_persona,
    rawCorrespondence: row.raw_correspondence ?? undefined,
    parsedMessages: parseParsedMessages(row.parsed_messages),
    partyAName: row.party_a_name,
    partyBName: row.party_b_name,
    submitterRole: row.submitter_role,
    imageDataUrl: row.image_data_url ?? undefined,
    imageCaption: row.image_caption ?? undefined,
    status: row.status,
    conversationId: row.conversation_id ?? undefined,
    appealCode: row.appeal_code,
    isPublic: Boolean(row.is_public),
    partyAIsRight,
    verdictWinner: row.verdict_winner ?? undefined,
    verdictHeadline: row.verdict_headline ?? undefined,
    verdictReasoning: row.verdict_reasoning ?? undefined,
    orderedRemedy: row.ordered_remedy ?? undefined,
    goldenQuote: row.golden_quote ?? undefined,
    verdictIssuedAt: row.verdict_issued_at
      ? Number(row.verdict_issued_at)
      : undefined,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    findings,
    research,
    exhibits,
    participants,
  };
}

export async function getCaseAuthHashes(
  caseId: string
): Promise<{ ownerTokenHash: string | null; appealTokenHash: string | null } | null> {
  const db = await ensureDb();
  const row = await db
    .prepare(`SELECT owner_token_hash, appeal_token_hash FROM cases WHERE id = ?`)
    .bind(caseId)
    .first<{
      owner_token_hash?: string | null;
      appeal_token_hash?: string | null;
    }>();
  if (!row) return null;
  return {
    ownerTokenHash: row.owner_token_hash ?? null,
    appealTokenHash: row.appeal_token_hash ?? null,
  };
}

export async function getCaseById(caseId: string): Promise<CaseRecord | null> {
  const db = await ensureDb();
  const row = await db
    .prepare(`SELECT * FROM cases WHERE id = ?`)
    .bind(caseId)
    .first<Record<string, any>>();
  if (!row) return null;
  return populateCaseRelations(db, row);
}

export async function getCaseByConversationId(
  conversationId: string
): Promise<CaseRecord | null> {
  const db = await ensureDb();
  const row = await db
    .prepare(
      `SELECT * FROM cases WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1`
    )
    .bind(conversationId)
    .first<Record<string, any>>();
  if (row) return populateCaseRelations(db, row);

  const linked = await db
    .prepare(
      `SELECT c.*
       FROM case_conversations cc
       JOIN cases c ON c.id = cc.case_id
       WHERE cc.conversation_id = ?
       LIMIT 1`
    )
    .bind(conversationId)
    .first<Record<string, any>>();
  if (!linked) return null;
  return populateCaseRelations(db, linked);
}

export async function getConversationIdForCaseAndKey(
  caseId: string,
  publicSignKey: string
): Promise<string | null> {
  const db = await ensureDb();
  const row = await db
    .prepare(
      `SELECT conversation_id
       FROM case_conversations
       WHERE case_id = ? AND public_sign_key = ?
       ORDER BY created_at DESC
       LIMIT 1`
    )
    .bind(caseId, publicSignKey)
    .first<{ conversation_id: string }>();
  return row?.conversation_id ?? null;
}

export async function isConversationLinkedToCase(
  caseId: string,
  conversationId: string
): Promise<boolean> {
  const db = await ensureDb();
  const primary = await db
    .prepare(`SELECT 1 AS ok FROM cases WHERE id = ? AND conversation_id = ? LIMIT 1`)
    .bind(caseId, conversationId)
    .first<{ ok: number }>();
  if (primary) return true;
  const linked = await db
    .prepare(
      `SELECT 1 AS ok FROM case_conversations WHERE case_id = ? AND conversation_id = ? LIMIT 1`
    )
    .bind(caseId, conversationId)
    .first<{ ok: number }>();
  return Boolean(linked);
}

export async function linkCaseConversation(params: {
  caseId: string;
  conversationId: string;
  publicSignKey?: string;
  setPrimary: boolean;
  now: number;
}): Promise<void> {
  const db = await ensureDb();
  const statements: D1PreparedStatement[] = [];
  if (params.setPrimary) {
    statements.push(
      db
        .prepare(
          `UPDATE cases SET conversation_id = ?, updated_at = ? WHERE id = ?`
        )
        .bind(params.conversationId, params.now, params.caseId)
    );
  }
  if (params.publicSignKey) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO case_conversations (conversation_id, case_id, public_sign_key, created_at)
           VALUES (?, ?, ?, ?)`
        )
        .bind(
          params.conversationId,
          params.caseId,
          params.publicSignKey,
          params.now
        )
    );
  }
  if (statements.length > 0) {
    await db.batch(statements);
  }
}

export async function getCaseByAppealCode(
  appealCode: string
): Promise<CaseRecord | null> {
  const db = await ensureDb();
  const row = await db
    .prepare(`SELECT * FROM cases WHERE UPPER(appeal_code) = UPPER(?) LIMIT 1`)
    .bind(appealCode.trim())
    .first<Record<string, any>>();
  if (!row) return null;
  return populateCaseRelations(db, row);
}

async function populateCaseRelations(
  db: D1Database,
  caseRow: Record<string, any>
): Promise<CaseRecord> {
  const caseId = caseRow.id;
  const [findingsRes, researchRes, exhibitsRes, participantsRes] =
    await db.batch<Record<string, any>>([
      db
        .prepare(
          `SELECT * FROM case_findings WHERE case_id = ? ORDER BY created_at ASC`
        )
        .bind(caseId),
      db
        .prepare(
          `SELECT * FROM case_research WHERE case_id = ? ORDER BY created_at ASC`
        )
        .bind(caseId),
      db
        .prepare(
          `SELECT * FROM case_exhibits WHERE case_id = ? ORDER BY created_at ASC`
        )
        .bind(caseId),
      db
        .prepare(
          `SELECT * FROM case_participants WHERE case_id = ? ORDER BY joined_at ASC`
        )
        .bind(caseId),
    ]);

  const findings: CaseFindingRow[] = (findingsRes.results || []).map((r) => ({
    id: r.id,
    caseId: r.case_id,
    findingType: r.finding_type,
    attributedTo: r.attributed_to,
    statement: r.statement,
    quoteOrProof: r.quote_or_proof ?? undefined,
    impact: r.impact,
    createdAt: Number(r.created_at),
  }));

  const research: CaseResearchRow[] = (researchRes.results || []).map((r) => ({
    id: r.id,
    caseId: r.case_id,
    query: r.query,
    factSummary: r.fact_summary,
    sourceTitle: r.source_title ?? undefined,
    sourceUrl: r.source_url ?? undefined,
    createdAt: Number(r.created_at),
  }));

  const exhibits: CaseExhibitRow[] = (exhibitsRes.results || []).map((r) => ({
    id: r.id,
    caseId: r.case_id,
    exhibitLabel: r.exhibit_label,
    submittedBy: r.submitted_by,
    partySide: r.party_side,
    kind: r.kind,
    title: r.title,
    content: r.content ?? undefined,
    imageUrl: r.image_url ?? undefined,
    createdAt: Number(r.created_at),
  }));

  const participants: CaseParticipantRow[] = (participantsRes.results || []).map(
    (r) => ({
      id: r.id,
      caseId: r.case_id,
      name: r.name,
      role: r.role,
      publicSignKey: r.public_sign_key ?? undefined,
      joinedAt: Number(r.joined_at),
    })
  );

  return mapCaseRow(caseRow, findings, research, exhibits, participants);
}

export async function listPublicCases(limit = 20): Promise<CaseRecord[]> {
  const db = await ensureDb();
  const res = await db
    .prepare(
      `SELECT * FROM cases WHERE is_public = 1 ORDER BY created_at DESC LIMIT ?`
    )
    .bind(limit)
    .all<Record<string, any>>();
  return Promise.all(
    (res.results || []).map((row) => populateCaseRelations(db, row))
  );
}
