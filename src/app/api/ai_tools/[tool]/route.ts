import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import {
  ensureDb,
  getCaseByConversationId,
  getCaseById,
  type CaseRecord,
} from "@/lib/db";
import { TOOL_NAMES } from "@/lib/judge-tools";
import { buildJudgeConversationContext } from "@/lib/judge-prompt";

function getSecretsToTry(): string[] {
  const webhookSecret = process.env.PROMPT2BOT_WEBHOOK_SECRET || "";
  const apiToken = process.env.PROMPT2BOT_API_TOKEN || "";
  return [webhookSecret, apiToken].filter(Boolean);
}

function sanitizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

interface SignedToolPayload<T> {
  payload: {
    meta: {
      botId: string;
      conversationId: string;
      userId: string;
      network: string;
      timestamp: string;
      nonce: string;
      toolCallId?: string;
      toolName?: string;
    };
    params: T;
  };
  signature: string;
}

function verifySignature<T>(body: SignedToolPayload<T>) {
  const secrets = getSecretsToTry();
  if (secrets.length === 0) {
    return { ok: false as const, status: 500, error: "Webhook secret is not configured" };
  }
  if (!body || typeof body !== "object" || !body.payload || typeof body.signature !== "string") {
    return { ok: false as const, status: 401, error: "Invalid signed tool payload" };
  }

  const payloadStr = JSON.stringify(body.payload);
  const sigBuf = Buffer.from(body.signature, "utf8");

  let verified = false;
  for (const sec of secrets) {
    const computedBuf = Buffer.from(
      createHmac("sha256", sec).update(payloadStr).digest("hex"),
      "utf8"
    );
    if (computedBuf.length === sigBuf.length && timingSafeEqual(computedBuf, sigBuf)) {
      verified = true;
      break;
    }
  }

  if (!verified) {
    return { ok: false as const, status: 401, error: "Invalid signature" };
  }

  const rawTs = body.payload.meta?.timestamp;
  const numTs = Number(rawTs);
  const tsMs = Number.isFinite(numTs)
    ? numTs < 1e12
      ? numTs * 1000
      : numTs
    : Date.parse(String(rawTs ?? ""));
  if (!Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > 10 * 60_000) {
    return { ok: false as const, status: 401, error: "Stale or invalid request timestamp" };
  }

  return {
    ok: true as const,
    meta: body.payload.meta,
    params: body.payload.params,
  };
}

async function resolveTargetCase(
  caseIdParam: string | undefined,
  conversationId: string | undefined
): Promise<CaseRecord | null> {
  if (caseIdParam) {
    const byId = await getCaseById(caseIdParam);
    if (byId) return byId;
  }
  if (conversationId) {
    const byConv = await getCaseByConversationId(conversationId);
    if (byConv) return byConv;
  }
  return null;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tool: string }> }
) {
  const { tool } = await params;

  let rawBody: SignedToolPayload<any>;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const verification = verifySignature(rawBody);
  if (!verification.ok) {
    return NextResponse.json(
      { error: verification.error },
      { status: verification.status }
    );
  }
  const { meta, params: toolParams } = verification;

  const convId = meta?.conversationId;
  console.log(`[ai_tools] Tool=${tool} convId=${convId}`);

  try {
    // 1. REMOTE CONFIG
    if (tool === TOOL_NAMES.REMOTE_CONFIG) {
      if (!convId) {
        return NextResponse.json({
          timezoneIANA: "UTC",
        });
      }

      const activeCase = await getCaseByConversationId(convId);
      if (!activeCase) {
        return NextResponse.json({
          conversationContext:
            "Note: Courtroom session active. If the user pastes a WhatsApp chat or describes a dispute directly in chat, analyze it and deliver a decisive judicial ruling.",
          timezoneIANA: "UTC",
        });
      }

      return NextResponse.json({
        conversationContext: buildJudgeConversationContext(activeCase),
        timezoneIANA: "UTC",
      });
    }

    const db = await ensureDb();

    // 2. LOG FINDING OF FACT
    if (tool === TOOL_NAMES.LOG_FINDING) {
      const targetCase = await resolveTargetCase(toolParams?.caseId, convId);
      if (!targetCase) {
        return NextResponse.json(
          { error: "Active case not found for this courtroom session." },
          { status: 404 }
        );
      }

      const findingId = globalThis.crypto.randomUUID();
      const findingType = toolParams.findingType || "admission";
      const attributedTo = toolParams.attributedTo || targetCase.partyAName;
      const statement = String(toolParams.statement || "").trim();
      const quoteOrProof = toolParams.quoteOrProof
        ? String(toolParams.quoteOrProof).trim()
        : null;
      const impact = toolParams.impact || "significant";
      const now = Date.now();

      await db.batch([
        db
          .prepare(
            `INSERT INTO case_findings (id, case_id, finding_type, attributed_to, statement, quote_or_proof, impact, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            findingId,
            targetCase.id,
            findingType,
            attributedTo,
            statement,
            quoteOrProof,
            impact,
            now
          ),
        db
          .prepare(`UPDATE cases SET updated_at = ? WHERE id = ?`)
          .bind(now, targetCase.id),
      ]);

      return NextResponse.json({
        success: true,
        findingId,
        caseId: targetCase.id,
        message: `Finding of fact logged to Docket ${targetCase.caseNumber}: "${statement}"`,
      });
    }

    // 3. LOG WEB RESEARCH
    if (tool === TOOL_NAMES.LOG_WEB_RESEARCH) {
      const targetCase = await resolveTargetCase(toolParams?.caseId, convId);
      if (!targetCase) {
        return NextResponse.json(
          { error: "Active case not found for this courtroom session." },
          { status: 404 }
        );
      }

      const researchId = globalThis.crypto.randomUUID();
      const query = String(toolParams.query || "").trim();
      const factSummary = String(toolParams.factSummary || "").trim();
      const sourceTitle = toolParams.sourceTitle
        ? String(toolParams.sourceTitle).trim()
        : null;
      const sourceUrl = sanitizeHttpUrl(toolParams.sourceUrl);
      const now = Date.now();

      await db.batch([
        db
          .prepare(
            `INSERT INTO case_research (id, case_id, query, fact_summary, source_title, source_url, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            researchId,
            targetCase.id,
            query,
            factSummary,
            sourceTitle,
            sourceUrl,
            now
          ),
        db
          .prepare(`UPDATE cases SET updated_at = ? WHERE id = ?`)
          .bind(now, targetCase.id),
      ]);

      return NextResponse.json({
        success: true,
        researchId,
        caseId: targetCase.id,
        message: `Web research precedent pinned to Docket ${targetCase.caseNumber}.`,
      });
    }

    // 4. ISSUE VERDICT or 5. AMEND VERDICT
    if (
      tool === TOOL_NAMES.ISSUE_VERDICT ||
      tool === TOOL_NAMES.AMEND_VERDICT
    ) {
      const targetCase = await resolveTargetCase(toolParams?.caseId, convId);
      if (!targetCase) {
        return NextResponse.json(
          { error: "Active case not found for this courtroom session." },
          { status: 404 }
        );
      }

      const updatedTitle = toolParams.caseTitle
        ? String(toolParams.caseTitle).trim()
        : targetCase.title;
      const updatedPartyA = toolParams.partyAName
        ? String(toolParams.partyAName).trim()
        : targetCase.partyAName;
      const updatedPartyB = toolParams.partyBName
        ? String(toolParams.partyBName).trim()
        : targetCase.partyBName;

      const rawWinner = String(toolParams.verdictWinner || "").trim();
      const partyAIsRight =
        typeof toolParams.partyAIsRight === "boolean"
          ? toolParams.partyAIsRight
          : rawWinner.toLowerCase() === updatedPartyA.toLowerCase();

      const verdictWinner = partyAIsRight ? updatedPartyA : updatedPartyB;
      const verdictLoser = partyAIsRight ? updatedPartyB : updatedPartyA;

      const verdictHeadline = String(
        toolParams.verdictHeadline || "The Court has reached a verdict."
      ).trim();
      const verdictReasoning = String(
        toolParams.verdictReasoning || ""
      ).trim();
      const orderedRemedy = String(toolParams.orderedRemedy || "").trim();
      const goldenQuote = toolParams.goldenQuote
        ? String(toolParams.goldenQuote).trim()
        : targetCase.goldenQuote || null;

      const newStatus =
        tool === TOOL_NAMES.AMEND_VERDICT ? "final_verdict" : "verdict_issued";
      const now = Date.now();

      await db
        .prepare(
          `UPDATE cases
           SET status = ?,
               party_a_is_right = ?,
               verdict_winner = ?,
               verdict_headline = ?,
               fault_pct_a = NULL,
               fault_pct_b = NULL,
               verdict_reasoning = ?,
               ordered_remedy = ?,
               golden_quote = COALESCE(?, golden_quote),
               verdict_issued_at = ?,
               updated_at = ?,
               title = ?,
               party_a_name = ?,
               party_b_name = ?
           WHERE id = ?`
        )
        .bind(
          newStatus,
          partyAIsRight ? 1 : 0,
          verdictWinner,
          verdictHeadline,
          verdictReasoning,
          orderedRemedy,
          goldenQuote,
          now,
          now,
          updatedTitle,
          updatedPartyA,
          updatedPartyB,
          targetCase.id
        )
        .run();

      return NextResponse.json({
        success: true,
        caseId: targetCase.id,
        caseNumber: targetCase.caseNumber,
        status: newStatus,
        partyAIsRight,
        verdictWinner,
        verdictLoser,
        verdictHeadline,
        orderedRemedy,
        message: `Official Verdict recorded on Docket ${targetCase.caseNumber}: ${verdictWinner} is right (over ${verdictLoser}). The ruling and reasoning are now live for the parties.`,
      });
    }

    return NextResponse.json({ error: `Unknown tool: ${tool}` }, { status: 404 });
  } catch (err: any) {
    console.error(`[ai_tools] Error in ${tool}:`, err);
    return NextResponse.json(
      { error: err?.message || "Internal tool execution error" },
      { status: 500 }
    );
  }
}
