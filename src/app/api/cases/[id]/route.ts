import { NextRequest, NextResponse } from "next/server";
import { injectContext } from "@/lib/p2b-client";
import {
  ensureDb,
  getCaseAuthHashes,
  getCaseByAppealCode,
  getCaseById,
  getConversationIdForCaseAndKey,
  isConversationLinkedToCase,
  linkCaseConversation,
} from "@/lib/db";
import { extractCaseToken, verifyCaseToken } from "@/lib/case-auth";

function getWebhookSecret(): string {
  return process.env.PROMPT2BOT_WEBHOOK_SECRET || "";
}

function parseDataUrl(dataUrl?: string | null): {
  mimeType: string;
  dataBase64: string;
} | null {
  if (!dataUrl || !dataUrl.startsWith("data:")) return null;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return {
    mimeType: match[1],
    dataBase64: match[2],
  };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    let caseRecord = await getCaseById(id);
    if (!caseRecord && id.length <= 8) {
      caseRecord = await getCaseByAppealCode(id);
    }
    if (!caseRecord) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    const token = extractCaseToken(req);
    const hashes = await getCaseAuthHashes(caseRecord.id);
    const role = await verifyCaseToken(token, hashes);

    if (!caseRecord.isPublic) {
      if (!token) {
        return NextResponse.json(
          { error: "Authentication required for private case" },
          { status: 401 }
        );
      }
      if (!role) {
        return NextResponse.json(
          { error: "Forbidden: invalid case token" },
          { status: 403 }
        );
      }
    }

    const key = new URL(req.url).searchParams.get("key")?.trim();
    const myConversationId = key
      ? await getConversationIdForCaseAndKey(caseRecord.id, key)
      : null;
    return NextResponse.json({
      case: caseRecord,
      accessRole: role ?? "public",
      ...(myConversationId ? { myConversationId } : {}),
    });
  } catch (err: any) {
    console.error("[GET /api/cases/[id]] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to fetch case" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const db = await ensureDb();

    const existing =
      (await getCaseById(id)) ||
      (id.length <= 8 ? await getCaseByAppealCode(id) : null);

    if (!existing) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    const token = extractCaseToken(req);
    if (!token) {
      return NextResponse.json(
        { error: "Authentication required to modify case" },
        { status: 401 }
      );
    }
    const hashes = await getCaseAuthHashes(existing.id);
    const role = await verifyCaseToken(token, hashes);
    if (!role) {
      return NextResponse.json(
        { error: "Forbidden: invalid case token" },
        { status: 403 }
      );
    }

    const action = body.action as string;
    const now = Date.now();
    const webhookSecret = getWebhookSecret();

    // 1. Link Alice & Bot conversationId to Case
    if (action === "link_conversation") {
      const conversationId = String(body.conversationId || "").trim();
      const publicSignKey = body.publicSignKey
        ? String(body.publicSignKey).trim()
        : undefined;
      if (!conversationId) {
        return NextResponse.json(
          { error: "conversationId is required" },
          { status: 400 }
        );
      }
      if (role !== "owner" && !publicSignKey) {
        return NextResponse.json(
          { error: "publicSignKey is required" },
          { status: 400 }
        );
      }

      const isSeedCase = existing.id.startsWith("seed-case-");
      const setPrimary =
        role === "owner" && !isSeedCase && !existing.conversationId;
      await linkCaseConversation({
        caseId: existing.id,
        conversationId,
        publicSignKey,
        setPrimary,
        now,
      });

      const updated = await getCaseById(existing.id);
      return NextResponse.json({ case: updated });
    }

    // 2. Add New Exhibit (Photo, Receipt, or Additional WhatsApp Messages)
    if (action === "add_exhibit") {
      if (role !== "owner") {
        return NextResponse.json(
          { error: "Forbidden: only the case creator can add petitioner exhibits" },
          { status: 403 }
        );
      }
      const submittedBy =
        String(body.submittedBy || "").trim() || existing.partyAName;
      const partySide =
        String(body.partySide || "").trim() || existing.partyAName;
      const title = String(body.title || "Additional Evidence").trim();
      const content = body.content ? String(body.content).trim() : null;
      const imageUrl = body.imageUrl ? String(body.imageUrl) : null;
      const kind = imageUrl ? "image" : "receipt";
      const label = `Exhibit ${String.fromCharCode(
        65 + existing.exhibits.length
      )}`;

      await db.batch([
        db
          .prepare(
            `INSERT INTO case_exhibits (id, case_id, exhibit_label, submitted_by, party_side, kind, title, content, image_url, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            globalThis.crypto.randomUUID(),
            existing.id,
            label,
            submittedBy,
            partySide,
            kind,
            title,
            content,
            imageUrl,
            now
          ),
        db
          .prepare(`UPDATE cases SET updated_at = ? WHERE id = ?`)
          .bind(now, existing.id),
      ]);

      const requestedExhibitConvId = body.conversationId
        ? String(body.conversationId).trim()
        : "";
      const exhibitConvId =
        requestedExhibitConvId &&
        (await isConversationLinkedToCase(existing.id, requestedExhibitConvId))
          ? requestedExhibitConvId
          : existing.conversationId;
      if (webhookSecret && exhibitConvId) {
        const inlineImg = parseDataUrl(imageUrl);
        await injectContext({
          secret: webhookSecret,
          preferredNetwork: "alice-and-bot",
          targetConversationId: exhibitConvId,
          context: `COURT CLERK NOTICE: New evidence [${label}: "${title}"] was just submitted to the Docket by ${submittedBy} (${partySide}).${
            content ? ` Details: "${content}".` : ""
          } Examine this new exhibit, log a finding via log_finding, and if it changes who is right or your reasoning, call amend_verdict or issue_verdict and announce your response in chat.`,
          ...(inlineImg
            ? {
                attachments: [
                  {
                    kind: "inline" as const,
                    mimeType: inlineImg.mimeType,
                    dataBase64: inlineImg.dataBase64,
                    caption: `${label}: ${title}`,
                  },
                ],
              }
            : {}),
        }).catch((err: unknown) =>
          console.warn("[add_exhibit] injectContext warning:", err)
        );
      }

      const updated = await getCaseById(existing.id);
      return NextResponse.json({ case: updated });
    }

    // 3. Submit Counterparty Appeal / Cross-Examination Testimony
    if (action === "submit_appeal") {
      const appellantName =
        String(body.appellantName || "").trim() || existing.partyBName;
      const testimony = String(body.testimony || "").trim();
      const imageUrl = body.imageUrl ? String(body.imageUrl) : null;
      const publicSignKey = body.publicSignKey
        ? String(body.publicSignKey)
        : null;

      if (!testimony && !imageUrl) {
        return NextResponse.json(
          { error: "Appeal testimony or counter-evidence is required" },
          { status: 400 }
        );
      }

      const label = `Appeal Brief (${appellantName})`;
      const statements = [
        db
          .prepare(
            `INSERT INTO case_exhibits (id, case_id, exhibit_label, submitted_by, party_side, kind, title, content, image_url, created_at)
             VALUES (?, ?, ?, ?, ?, 'appeal', ?, ?, ?, ?)`
          )
          .bind(
            globalThis.crypto.randomUUID(),
            existing.id,
            label,
            appellantName,
            existing.partyBName,
            `Counter-Appeal by ${appellantName}`,
            testimony,
            imageUrl,
            now
          ),
      ];

      const alreadyJoined = existing.participants.some(
        (p) => p.name.toLowerCase() === appellantName.toLowerCase()
      );
      if (!alreadyJoined) {
        statements.push(
          db
            .prepare(
              `INSERT INTO case_participants (id, case_id, name, role, public_sign_key, joined_at)
               VALUES (?, ?, ?, 'Respondent', ?, ?)`
            )
            .bind(
              globalThis.crypto.randomUUID(),
              existing.id,
              appellantName,
              publicSignKey,
              now
            )
        );
      }

      statements.push(
        db
          .prepare(`UPDATE cases SET status = 'appealed', updated_at = ? WHERE id = ?`)
          .bind(now, existing.id)
      );

      await db.batch(statements);

      const requestedAppealConvId = body.conversationId
        ? String(body.conversationId).trim()
        : "";
      const appealConvId =
        requestedAppealConvId &&
        (await isConversationLinkedToCase(existing.id, requestedAppealConvId))
          ? requestedAppealConvId
          : existing.conversationId;
      if (webhookSecret && appealConvId) {
        const inlineImg = parseDataUrl(imageUrl);
        await injectContext({
          secret: webhookSecret,
          preferredNetwork: "alice-and-bot",
          targetConversationId: appealConvId,
          context: `APPELLATE COURT NOTICE: Counterparty ${appellantName} has answered the Court Summons and filed an Official Appeal / Counter-Testimony on Docket ${existing.caseNumber}: "${testimony}". Evaluate ${appellantName}'s defense against the existing record, call log_finding for any new facts, and call amend_verdict to either UPHOLD your original binary verdict or OVERTURN it, explaining your full reasoning and why. Address both ${existing.partyAName} and ${appellantName} in the courtroom chat.`,
          ...(inlineImg
            ? {
                attachments: [
                  {
                    kind: "inline" as const,
                    mimeType: inlineImg.mimeType,
                    dataBase64: inlineImg.dataBase64,
                    caption: `Counter-evidence from ${appellantName}`,
                  },
                ],
              }
            : {}),
        }).catch((err: unknown) =>
          console.warn("[submit_appeal] injectContext warning:", err)
        );
      }

      const updated = await getCaseById(existing.id);
      return NextResponse.json({ case: updated });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: any) {
    console.error("[PATCH /api/cases/[id]] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to update case" },
      { status: 500 }
    );
  }
}
