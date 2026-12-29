"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { getVerdictSides, type CaseRecord } from "@/lib/db";
import {
  parseWhatsAppCorrespondence,
  SAMPLE_CASE_PRESETS,
  type SampleCasePreset,
} from "@/lib/whatsapp-parser";
import {
  ensureAliceIdentity,
  createCaseConversation,
  sendOpeningCaseBrief,
} from "@/lib/alice-and-bot";
import {
  getLocalCaseIds,
  getLocalCaseTokens,
  saveLocalCaseAppealToken,
  saveLocalCaseConversation,
  saveLocalCaseId,
  saveLocalCaseToken,
} from "@/lib/case-storage";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowUpRight, ImagePlus, X } from "lucide-react";

export default function HomePage() {
  const router = useRouter();

  // Single unified input state
  const [inputText, setInputText] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStep, setSubmitStep] = useState("");

  // Docket Lists
  const [publicCases, setPublicCases] = useState<CaseRecord[]>([]);
  const [myCases, setMyCases] = useState<CaseRecord[]>([]);
  const [loadingDocket, setLoadingDocket] = useState(true);

  const parsedPreview = useMemo(
    () => parseWhatsAppCorrespondence(inputText),
    [inputText]
  );

  const attachFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please attach an image or screenshot.");
      return;
    }
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // Global paste listener for screenshots (Ctrl+V)
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            attachFile(file);
            toast.success("Screenshot attached!");
          }
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, []);

  // Load Public Docket & User's Local Cases
  useEffect(() => {
    const localIds = getLocalCaseIds();
    const localTokens = getLocalCaseTokens();
    const scopedTokens: Record<string, string> = {};
    for (const id of localIds) {
      if (localTokens[id]) scopedTokens[id] = localTokens[id];
    }
    const query =
      localIds.length > 0 ? `?ids=${encodeURIComponent(localIds.join(","))}` : "";
    const headers: Record<string, string> = {};
    if (Object.keys(scopedTokens).length > 0) {
      headers["X-Case-Tokens"] = JSON.stringify(scopedTokens);
    }
    fetch(`/api/cases${query}`, { headers })
      .then((r) => r.json())
      .then((data) => {
        if (data.cases) setPublicCases(data.cases);
        if (data.myCases) setMyCases(data.myCases);
      })
      .catch(console.error)
      .finally(() => setLoadingDocket(false));
  }, []);

  const handleLoadSample = (sample: SampleCasePreset) => {
    setInputText(`${sample.correspondence}\n\n${sample.contextNote}`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) attachFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) attachFile(file);
  };

  const handleSummonJudge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() && !imageDataUrl) {
      toast.error("Paste a WhatsApp chat, describe the dispute, or drop a screenshot first.");
      return;
    }

    setIsSubmitting(true);
    try {
      const effectivePartyA = parsedPreview.speakers[0] || "Party A";
      const effectivePartyB = parsedPreview.speakers[1] || "Party B";

      const autoTitle =
        parsedPreview.speakers.length >= 2
          ? `${effectivePartyA} v. ${effectivePartyB}`
          : inputText.trim()
          ? inputText.trim().split("\n")[0].slice(0, 60)
          : "Visual Evidence Dispute";

      setSubmitStep("Opening courtroom...");
      const creds = await ensureAliceIdentity(effectivePartyA);

      const createRes = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: autoTitle,
          summary:
            inputText.trim().slice(0, 280) ||
            "Analyze the attached visual evidence and issue a decisive verdict.",
          category: imageDataUrl && !inputText.trim() ? "screenshot" : "whatsapp",
          judgePersona: "supreme",
          rawCorrespondence: inputText.trim() || undefined,
          partyAName: effectivePartyA,
          partyBName: effectivePartyB,
          submitterRole: effectivePartyA,
          imageDataUrl: imageDataUrl || undefined,
          isPublic: true,
          publicSignKey: creds.publicSignKey,
        }),
      });

      if (!createRes.ok) {
        throw new Error("Failed to register case");
      }

      const {
        case: createdCase,
        ownerToken,
        appealToken,
      } = (await createRes.json()) as {
        case: CaseRecord;
        ownerToken?: string;
        appealToken?: string;
      };
      saveLocalCaseId(createdCase.id);
      if (ownerToken) saveLocalCaseToken(createdCase.id, ownerToken);
      if (appealToken) saveLocalCaseAppealToken(createdCase.id, appealToken);

      setSubmitStep("Summoning The Judge...");
      const convRes = await createCaseConversation({
        caseNumber: createdCase.caseNumber,
        title: createdCase.title,
        participantKeys: [creds.publicSignKey],
        credentials: creds,
      });

      if ("conversationId" in convRes && convRes.conversationId) {
        saveLocalCaseConversation(
          createdCase.id,
          creds.publicSignKey,
          convRes.conversationId
        );
        await fetch(`/api/cases/${createdCase.id}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(ownerToken ? { Authorization: `Bearer ${ownerToken}` } : {}),
          },
          body: JSON.stringify({
            action: "link_conversation",
            conversationId: convRes.conversationId,
            publicSignKey: creds.publicSignKey,
          }),
        });

        const briefLines = [
          `⚖️ **CASE ${createdCase.caseNumber}**`,
        ];
        if (createdCase.rawCorrespondence) {
          briefLines.push(
            `\n\`\`\`\n${createdCase.rawCorrespondence.slice(0, 3500)}\n\`\`\``
          );
        }
        briefLines.push(
          `\nYour Honor, analyze this evidence, log your findings of fact, issue a binary verdict on who is right, and explain your reasoning.`
        );

        await sendOpeningCaseBrief({
          conversationId: convRes.conversationId,
          credentials: creds,
          briefText: briefLines.join("\n"),
          imageFile,
        });
      }

      router.push(`/case/${createdCase.id}`);
    } catch (err: any) {
      console.error("Error filing case:", err);
      toast.error(err?.message || "Could not file case");
      setIsSubmitting(false);
      setSubmitStep("");
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <Navbar />

      <main className="mx-auto w-full max-w-xl flex-1 space-y-10 px-6 py-12 sm:py-16">
        {/* Hero */}
        <section className="space-y-5">
          <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
            Settle any argument with one verdict.
          </h1>
          <p className="max-w-md text-sm text-neutral-500 dark:text-neutral-400 sm:text-base">
            Paste a WhatsApp chat, drop a screenshot, or just describe the
            fight. The Judge reads the receipts, rules who&apos;s right, and
            explains why.
          </p>
        </section>

        {/* Composer */}
        <form
          onSubmit={handleSummonJudge}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`overflow-hidden rounded-2xl border bg-white transition-colors dark:bg-neutral-950 ${
            isDragging
              ? "border-neutral-900 dark:border-neutral-100"
              : "border-neutral-200 focus-within:border-neutral-400 dark:border-neutral-800 dark:focus-within:border-neutral-600"
          }`}
        >
          <div className="space-y-3 p-4 sm:p-5">
            <Textarea
              placeholder={`Paste WhatsApp messages, describe the dispute, or press Ctrl+V for a screenshot…

[10/18/26, 11:42 PM] Liam: Total for dinner was $840, so $120 each!
[10/18/26, 11:44 PM] Maya: Wait, I only had a $22 salad and tap water…`}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              rows={7}
              className="resize-none border-0 bg-transparent p-0 font-mono text-xs leading-relaxed shadow-none focus-visible:ring-0 sm:text-[13px]"
            />

            {/* Attached image */}
            {imageDataUrl && (
              <div className="inline-flex items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-2 pr-3 dark:border-neutral-800 dark:bg-neutral-900">
                <img
                  src={imageDataUrl}
                  alt="Attached evidence"
                  className="h-12 w-12 rounded-lg border border-neutral-200 object-cover dark:border-neutral-800"
                />
                <div className="text-xs">
                  <p className="font-medium">Screenshot attached</p>
                  <p className="font-mono text-[11px] text-neutral-400">
                    ready to review
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setImageDataUrl(null);
                    setImageFile(null);
                  }}
                  className="ml-1 rounded-full p-1 text-neutral-400 transition-colors hover:bg-neutral-200/60 hover:text-neutral-900 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* Action bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 px-4 py-3 sm:px-5 dark:border-neutral-900">
            <div className="flex items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-900">
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{imageDataUrl ? "Change photo" : "Add screenshot"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </label>

              {parsedPreview.isStructuredChat && (
                <span className="hidden font-mono text-[11px] text-neutral-400 sm:inline-block">
                  {parsedPreview.messages.length} msgs ·{" "}
                  {parsedPreview.speakers.slice(0, 2).join(" v ")}
                </span>
              )}
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-10 cursor-pointer gap-2 rounded-full bg-neutral-900 px-5 text-sm font-medium text-white transition-colors hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
            >
              <span>
                {isSubmitting ? submitStep || "Reading the receipts…" : "Get verdict"}
              </span>
              <ArrowUpRight className="h-4 w-4" />
            </Button>
          </div>
        </form>

        {/* Samples */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono text-[11px] text-neutral-400">
            try an example
          </span>
          {SAMPLE_CASE_PRESETS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => handleLoadSample(sample)}
              className="cursor-pointer rounded-full bg-neutral-100 px-3 py-1 text-[11px] text-neutral-700 transition-colors hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {/* Your cases */}
        {myCases.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold">Your cases</h2>
            <div className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800">
              {myCases.map((c) => (
                <CaseDocketCard key={c.id} caseData={c} />
              ))}
            </div>
          </section>
        )}

        {/* Public docket */}
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold">Recent verdicts</h2>
            <span className="font-mono text-[11px] uppercase tracking-wider text-neutral-400">
              public docket
            </span>
          </div>

          {loadingDocket ? (
            <div className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-24 animate-pulse border-b border-neutral-100 bg-neutral-50/60 p-5 last:border-b-0 dark:border-neutral-900 dark:bg-neutral-900/40"
                />
              ))}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800">
              {publicCases.slice(0, 6).map((c) => (
                <CaseDocketCard key={c.id} caseData={c} />
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-xl flex-wrap items-center justify-between gap-3 px-6 pb-8 text-xs text-neutral-400">
        <span>No signup · anonymous · entertainment only</span>
        <div className="flex items-center gap-4">
          <Link
            href="/privacy"
            className="transition-colors hover:text-neutral-700 dark:hover:text-neutral-200"
          >
            Privacy
          </Link>
          <Link
            href="/terms"
            className="transition-colors hover:text-neutral-700 dark:hover:text-neutral-200"
          >
            Terms
          </Link>
          <span className="font-mono text-[11px]">judge.uriv.me</span>
        </div>
      </footer>
    </div>
  );
}

function CaseDocketCard({ caseData }: { caseData: CaseRecord }) {
  const hasVerdict = Boolean(caseData.verdictHeadline);
  const sides = getVerdictSides(caseData);

  return (
    <Link
      href={`/case/${caseData.id}`}
      className="group block border-b border-neutral-100 p-5 transition-colors last:border-b-0 hover:bg-neutral-50/70 dark:border-neutral-900 dark:hover:bg-neutral-900/40"
    >
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-neutral-400">
            {caseData.partyAName} v. {caseData.partyBName}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
            {hasVerdict && sides
              ? `${sides.winner} is right`
              : "deliberating"}
          </span>
        </div>

        <h3 className="line-clamp-1 text-sm font-semibold tracking-tight">
          {caseData.title}
        </h3>

        <p className="line-clamp-2 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
          {hasVerdict ? `“${caseData.verdictHeadline}”` : caseData.summary}
        </p>
      </div>

      {hasVerdict && sides && (
        <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
          <span className="rounded-full bg-neutral-900 px-2.5 py-0.5 text-white dark:bg-neutral-100 dark:text-neutral-900">
            ✓ {sides.winner} · right
          </span>
          <span className="rounded-full border border-neutral-200 px-2.5 py-0.5 text-neutral-400 line-through dark:border-neutral-800">
            {sides.loser} · wrong
          </span>
        </div>
      )}
    </Link>
  );
}
