"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import confetti from "canvas-confetti";
import { toast } from "sonner";
import { getVerdictSides, type CaseRecord } from "@/lib/db";
import {
  ensureAliceIdentity,
  loadLocalCredentials,
  createCaseConversation,
  hasConversationAccess,
  sendOpeningCaseBrief,
  type Credentials,
} from "@/lib/alice-and-bot";
import {
  getLocalCaseAppealToken,
  getLocalCaseConversation,
  getLocalCaseToken,
  saveLocalCaseConversation,
  saveLocalCaseId,
  saveLocalCaseToken,
} from "@/lib/case-storage";
import { PERSONA_DESCRIPTIONS } from "@/lib/judge-prompt";
import { Navbar } from "@/components/Navbar";
import { WhatsAppTranscriptView } from "@/components/WhatsAppTranscriptView";
import { VerdictCertificateModal } from "@/components/VerdictCertificateModal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Share2,
  FileText,
  Globe,
  Upload,
  Copy,
  Check,
  ArrowLeft,
  Sparkles,
  ExternalLink,
  ShieldAlert,
  Scale,
} from "lucide-react";

const AliceChat = dynamic(() => import("@/components/AliceChat"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-card min-h-[500px] rounded-2xl border-2 border-border">
      <div className="w-7 h-7 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
        Opening Courtroom Bench...
      </span>
    </div>
  ),
});

interface CourtroomClientProps {
  caseIdOrCode: string;
}

export default function CourtroomClient({
  caseIdOrCode: rawCaseIdOrCode,
}: CourtroomClientProps) {
  const pathname = usePathname();
  const caseIdOrCode =
    rawCaseIdOrCode === "_"
      ? decodeURIComponent(
          (pathname || (typeof window !== "undefined" ? window.location.pathname : ""))
            .split("/")
            .filter(Boolean)
            .pop() || rawCaseIdOrCode
        )
      : rawCaseIdOrCode;
  const [caseData, setCaseData] = useState<CaseRecord | null>(null);
  const [accessRole, setAccessRole] = useState<"owner" | "participant" | "public">("public");
  const [caseToken, setCaseToken] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const queryParams = new URLSearchParams(window.location.search);
    const urlToken = hashParams.get("token") || queryParams.get("token");
    if (urlToken) {
      saveLocalCaseToken(caseIdOrCode, urlToken);
      return urlToken;
    }
    return getLocalCaseToken(caseIdOrCode);
  });
  const [serverMyConversationId, setServerMyConversationId] = useState<string | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [credentials, setCredentials] = useState<Credentials | null>(
    loadLocalCredentials
  );
  const [certificateOpen, setCertificateOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Additional Exhibit form state
  const [exhibitTitle, setExhibitTitle] = useState("");
  const [exhibitContent, setExhibitContent] = useState("");
  const [exhibitImage, setExhibitImage] = useState<string | null>(null);
  const [submittingExhibit, setSubmittingExhibit] = useState(false);

  // Counter-Appeal form state
  const [appellantName, setAppellantName] = useState("");
  const [appealTestimony, setAppealTestimony] = useState("");
  const [appealImage, setAppealImage] = useState<string | null>(null);
  const [submittingAppeal, setSubmittingAppeal] = useState(false);

  const provisioningRef = useRef(false);
  const celebratedVerdictRef = useRef<string | null>(null);

  // Absorb token from URL hash/query into localStorage and strip it from address bar
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const queryParams = new URLSearchParams(window.location.search);
    const urlToken = hashParams.get("token") || queryParams.get("token");
    if (urlToken) {
      saveLocalCaseToken(caseIdOrCode, urlToken);
      setCaseToken(urlToken);
      const cleanUrl = `${window.location.pathname}`;
      window.history.replaceState(null, "", cleanUrl);
    } else {
      const stored = getLocalCaseToken(caseIdOrCode);
      if (stored && stored !== caseToken) setCaseToken(stored);
    }
  }, [caseIdOrCode, caseToken]);

  const fetchCase = useCallback(async () => {
    try {
      const keyParam = credentials?.publicSignKey
        ? `?key=${encodeURIComponent(credentials.publicSignKey)}`
        : "";
      const activeToken =
        caseToken ||
        getLocalCaseToken(caseIdOrCode) ||
        (caseData?.id ? getLocalCaseToken(caseData.id) : null);
      const res = await fetch(
        `/api/cases/${encodeURIComponent(caseIdOrCode)}${keyParam}`,
        {
          cache: "no-store",
          headers: activeToken
            ? { Authorization: `Bearer ${activeToken}` }
            : undefined,
        }
      );
      if (!res.ok) {
        setIsLoading(false);
        return;
      }
      const data = await res.json();
      if (data.case) {
        setCaseData(data.case);
        if (
          data.accessRole === "owner" ||
          data.accessRole === "participant" ||
          data.accessRole === "public"
        ) {
          setAccessRole(data.accessRole);
        }
        if (activeToken && data.case.id !== caseIdOrCode) {
          saveLocalCaseToken(data.case.id, activeToken);
        }
        if (data.myConversationId) {
          setServerMyConversationId(data.myConversationId);
        }
        saveLocalCaseId(data.case.id);
      }
    } catch (err) {
      console.error("Error polling case:", err);
    } finally {
      setIsLoading(false);
    }
  }, [caseIdOrCode, credentials?.publicSignKey, caseToken, caseData?.id]);

  useEffect(() => {
    fetchCase();
    const interval = setInterval(fetchCase, 2500);
    return () => clearInterval(interval);
  }, [fetchCase]);

  // Ensure Alice identity once (deduplicated in ensureAliceIdentity)
  useEffect(() => {
    if (!credentials) {
      ensureAliceIdentity("Participant").then((c) => setCredentials(c));
    }
  }, [credentials]);

  // Trigger confetti when a verdict first arrives
  useEffect(() => {
    if (
      caseData?.verdictHeadline &&
      celebratedVerdictRef.current !== caseData.verdictHeadline
    ) {
      if (celebratedVerdictRef.current !== null) {
        // Live transition to verdict!
        toast.success(`Verdict Rendered: "${caseData.verdictHeadline}"`);
        try {
          confetti({
            particleCount: 70,
            spread: 65,
            origin: { y: 0.6 },
          });
        } catch {
          // ignore confetti errors
        }
      }
      celebratedVerdictRef.current = caseData.verdictHeadline;
    } else if (caseData && !caseData.verdictHeadline) {
      celebratedVerdictRef.current = "";
    }
  }, [caseData]);

  // Reset resolved conversation when switching case or identity
  useEffect(() => {
    setActiveConversationId(null);
    provisioningRef.current = false;
  }, [caseIdOrCode, credentials?.publicSignKey]);

  // Resolve or auto-provision an accessible Alice & Bot conversation for the current visitor
  useEffect(() => {
    if (
      !caseData ||
      !credentials ||
      activeConversationId ||
      provisioningRef.current
    ) {
      return;
    }

    provisioningRef.current = true;
    (async () => {
      try {
        const candidates = Array.from(
          new Set(
            [
              getLocalCaseConversation(caseData.id, credentials.publicSignKey),
              serverMyConversationId,
              caseData.conversationId,
            ].filter((v): v is string => Boolean(v))
          )
        );

        for (const candidateId of candidates) {
          if (await hasConversationAccess(candidateId, credentials)) {
            saveLocalCaseConversation(
              caseData.id,
              credentials.publicSignKey,
              candidateId
            );
            setActiveConversationId(candidateId);
            return;
          }
        }

        const convRes = await createCaseConversation({
          caseNumber: caseData.caseNumber,
          title: caseData.title,
          participantKeys: [credentials.publicSignKey],
          credentials,
        });

        if ("conversationId" in convRes && convRes.conversationId) {
          saveLocalCaseConversation(
            caseData.id,
            credentials.publicSignKey,
            convRes.conversationId
          );

          const activeToken =
            caseToken || getLocalCaseToken(caseData.id) || getLocalCaseToken(caseIdOrCode);
          if (activeToken) {
            await fetch(`/api/cases/${caseData.id}`, {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${activeToken}`,
              },
              body: JSON.stringify({
                action: "link_conversation",
                conversationId: convRes.conversationId,
                publicSignKey: credentials.publicSignKey,
              }),
            });
          }

          setActiveConversationId(convRes.conversationId);

          // Only auto-send an opening brief if this case hasn't been ruled on yet
          if (!caseData.verdictHeadline) {
            const briefLines = [
              `⚖️ **OFFICIAL CASE FILING — ${caseData.caseNumber}**`,
              `**Case:** ${caseData.title} (${caseData.partyAName} v. ${caseData.partyBName})`,
              `**Filed by:** ${caseData.submitterRole}`,
              `**Charge / Question:** ${caseData.summary}`,
            ];
            if (caseData.rawCorrespondence) {
              briefLines.push(
                `\n**Submitted WhatsApp / Chat Correspondence:**\n\`\`\`\n${caseData.rawCorrespondence.slice(
                  0,
                  3500
                )}\n\`\`\``
              );
            }
            if (caseData.imageCaption) {
              briefLines.push(
                `\n**Attached Photo Evidence Note:** ${caseData.imageCaption}`
              );
            }
            briefLines.push(
              `\nYour Honor, please analyze the evidence, log your findings of fact, issue a binary verdict on who is right, and explain your reasoning.`
            );

            let imageFile: File | null = null;
            if (
              caseData.imageDataUrl &&
              caseData.imageDataUrl.startsWith("data:")
            ) {
              try {
                const resp = await fetch(caseData.imageDataUrl);
                const blob = await resp.blob();
                imageFile = new File([blob], "evidence-exhibit.png", {
                  type: blob.type || "image/png",
                });
              } catch {
                // ignore conversion error
              }
            }

            await sendOpeningCaseBrief({
              conversationId: convRes.conversationId,
              credentials,
              briefText: briefLines.join("\n"),
              imageFile,
            });
          }

          await fetchCase();
        } else {
          provisioningRef.current = false;
        }
      } catch (err) {
        console.error("Failed to provision courtroom session:", err);
        provisioningRef.current = false;
      }
    })();
  }, [
    caseData,
    credentials,
    activeConversationId,
    serverMyConversationId,
    fetchCase,
  ]);

  const handleImageFileSelect = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string | null) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setter(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddExhibit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseData) return;
    if (!exhibitTitle.trim() && !exhibitContent.trim() && !exhibitImage) {
      toast.error("Please provide an exhibit description or upload an image.");
      return;
    }

    setSubmittingExhibit(true);
    try {
      const activeToken =
        caseToken || getLocalCaseToken(caseData.id) || getLocalCaseToken(caseIdOrCode);
      if (!activeToken) {
        throw new Error("Only the case creator can file petitioner exhibits.");
      }
      const res = await fetch(`/api/cases/${caseData.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify({
          action: "add_exhibit",
          submittedBy: caseData.submitterRole,
          partySide: caseData.partyAName,
          title: exhibitTitle.trim() || "Supplementary Evidence",
          content: exhibitContent.trim() || undefined,
          imageUrl: exhibitImage || undefined,
          conversationId: activeConversationId || undefined,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to submit exhibit");
      }
      const data = await res.json();
      setCaseData(data.case);
      setExhibitTitle("");
      setExhibitContent("");
      setExhibitImage(null);
      toast.success(
        "Exhibit added to the Docket! The Honorable Judge has been notified."
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to add exhibit");
    } finally {
      setSubmittingExhibit(false);
    }
  };

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseData) return;
    if (!appealTestimony.trim() && !appealImage) {
      toast.error("Please enter your counter-testimony or upload proof.");
      return;
    }

    setSubmittingAppeal(true);
    try {
      const activeToken =
        caseToken || getLocalCaseToken(caseData.id) || getLocalCaseToken(caseIdOrCode);
      if (!activeToken) {
        throw new Error("Open the case via the official summons link to file an appeal.");
      }
      const res = await fetch(`/api/cases/${caseData.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify({
          action: "submit_appeal",
          appellantName: appellantName.trim() || caseData.partyBName,
          testimony: appealTestimony.trim(),
          imageUrl: appealImage || undefined,
          publicSignKey: credentials?.publicSignKey,
          conversationId: activeConversationId || undefined,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to file appeal");
      }
      const data = await res.json();
      setCaseData(data.case);
      setAppealTestimony("");
      setAppealImage(null);
      toast.success(
        "Official Appeal Filed! The Judge is conducting an Appellate Review."
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to submit appeal");
    } finally {
      setSubmittingAppeal(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col bg-white dark:bg-neutral-950">
        <Navbar showNewCaseButton />
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-900 border-t-transparent dark:border-neutral-100" />
          <div className="space-y-1 text-center">
            <h3 className="text-sm font-semibold">Convening the court…</h3>
            <p className="font-mono text-[11px] uppercase tracking-wider text-neutral-400">
              loading the record
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!caseData) {
    return (
      <div className="flex min-h-screen flex-col bg-white dark:bg-neutral-950">
        <Navbar showNewCaseButton />
        <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 text-neutral-400 dark:border-neutral-800">
            <Scale className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold tracking-tight">Case not found</h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Nothing matches &ldquo;{caseIdOrCode}&rdquo;. Check the 6-character
            summons code, or file a new case.
          </p>
          <Link href="/">
            <Button className="h-9 rounded-full bg-neutral-900 px-4 text-xs font-medium text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200">
              Back to filing desk
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const hasVerdict = Boolean(caseData.verdictHeadline);
  const sides = getVerdictSides(caseData);
  const personaInfo =
    PERSONA_DESCRIPTIONS[caseData.judgePersona] || PERSONA_DESCRIPTIONS.supreme;

  const storedAppealToken = getLocalCaseAppealToken(caseData.id);
  const baseCaseUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/case/${caseData.id}`
      : `https://judge.uriv.me/case/${caseData.id}`;
  const caseUrl = storedAppealToken
    ? `${baseCaseUrl}#token=${encodeURIComponent(storedAppealToken)}`
    : baseCaseUrl;
  const canAddExhibit = accessRole === "owner";
  const canSubmitAppeal = accessRole === "owner" || accessRole === "participant";

  const handleShareToWhatsApp = () => {
    const text =
      hasVerdict && sides
        ? `⚖️ *OFFICIAL AI VERDICT (${caseData.caseNumber})*\n*${caseData.partyAName} v. ${caseData.partyBName}*\n\n✓ *Right:* ${sides.winner}\n✕ *Wrong:* ${sides.loser}\n💬 *Ruling:* "${caseData.verdictHeadline}"\n📜 *Order:* ${caseData.orderedRemedy}\n\n👉 Read the full reasoning or file an appeal (Code: ${caseData.appealCode}):\n${caseUrl}`
        : `⚖️ *COURT SUMMONS (${caseData.caseNumber})*\nI just submitted our dispute (${caseData.title}) to The AI Judge.\n\n👉 Enter the courtroom or submit your defense (Code: ${caseData.appealCode}):\n${caseUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  };

  const handleCopySummons = () => {
    navigator.clipboard.writeText(caseUrl);
    setCopiedCode(true);
    toast.success("Courtroom & Appeal link copied!");
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <Navbar showNewCaseButton />

      {/* Case header */}
      <div className="border-b border-neutral-100 dark:border-neutral-900">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-4 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3 sm:items-center">
            <Link
              href="/"
              className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-400 transition-colors hover:text-neutral-900 dark:border-neutral-800 dark:hover:text-neutral-100"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-mono text-[11px] uppercase tracking-wider text-neutral-400">
                  {caseData.caseNumber}
                </span>
                <span className="text-neutral-300 dark:text-neutral-700">/</span>
                <span className="font-mono text-[11px] uppercase tracking-wider text-neutral-400">
                  {caseData.status === "final_verdict"
                    ? "final appellate ruling"
                    : hasVerdict
                    ? "verdict issued"
                    : caseData.status === "appealed"
                    ? "under appeal"
                    : "deliberating"}
                </span>
              </div>

              <h1 className="mt-0.5 truncate text-base font-semibold tracking-tight sm:text-lg">
                {caseData.partyAName}
                <span className="px-1.5 font-normal text-neutral-400">v.</span>
                {caseData.partyBName}
                <span className="ml-2 hidden font-normal text-neutral-400 sm:inline">
                  — {caseData.title}
                </span>
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasVerdict && (
              <Button
                size="sm"
                onClick={() => setCertificateOpen(true)}
                className="h-9 gap-1.5 rounded-full bg-neutral-900 px-4 text-xs font-medium text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
              >
                <Scale className="h-3.5 w-3.5" />
                <span>Verdict card</span>
              </Button>
            )}

            <Button
              size="sm"
              variant="outline"
              onClick={handleShareToWhatsApp}
              className="h-9 gap-1.5 rounded-full border-neutral-200 px-4 text-xs font-medium dark:border-neutral-800"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>{hasVerdict ? "Share verdict" : "Summon"}</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopySummons}
              className="h-9 gap-1.5 rounded-full px-3 font-mono text-[11px] font-normal text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
            >
              {copiedCode ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{caseData.appealCode}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Verdict banner */}
      {hasVerdict && sides && (
        <div className="border-b border-neutral-100 bg-neutral-50/70 dark:border-neutral-900 dark:bg-neutral-900/40">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                <span>official verdict</span>
                <span>·</span>
                <span>{sides.winner} is right</span>
              </div>
              <p className="text-sm font-semibold leading-snug tracking-tight sm:text-base">
                &ldquo;{caseData.verdictHeadline}&rdquo;
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider">
              <span className="rounded-full bg-neutral-900 px-3 py-1 text-white dark:bg-neutral-100 dark:text-neutral-900">
                ✓ {sides.winner} · right
              </span>
              <span className="rounded-full border border-neutral-200 px-3 py-1 text-neutral-400 line-through dark:border-neutral-800">
                {sides.loser} · wrong
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Courtroom */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-5 py-5 sm:px-6 lg:flex-row">
        {/* Hearing */}
        <div className="flex min-h-[540px] w-full flex-col lg:w-[56%]">
          <div className="flex items-center justify-between px-1 pb-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-neutral-900 dark:bg-neutral-100" />
              <span className="font-medium">Live hearing</span>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
              ask · object · add proof
            </span>
          </div>

          {credentials && activeConversationId ? (
            <AliceChat
              conversationId={activeConversationId}
              credentials={credentials}
              emptyMessage={
                hasVerdict
                  ? "Verdict is on the record. Ask the Judge why, challenge a point, or add proof below."
                  : "Say your piece — or drop extra screenshots below."
              }
            />
          ) : (
            <div className="flex min-h-[500px] flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-neutral-200 p-8 text-center dark:border-neutral-800">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-900 border-t-transparent dark:border-neutral-100" />
              <p className="text-sm font-medium">
                Reading case {caseData.caseNumber}…
              </p>
              <p className="max-w-xs text-xs text-neutral-500 dark:text-neutral-400">
                The Judge is going through the correspondence and noting findings
                of fact.
              </p>
            </div>
          )}
        </div>

        {/* Docket */}
        <div className="flex min-h-[540px] w-full flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 dark:border-neutral-800 dark:bg-neutral-950 lg:w-[44%]">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <FileText className="h-3.5 w-3.5" />
                <span>Case docket</span>
              </h2>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                findings · research · exhibits · appeal
              </p>
            </div>

            <span className="shrink-0 font-mono text-[10px] text-neutral-400">
              {caseData.findings.length}F · {caseData.exhibits.length}E
            </span>
          </div>

          <Tabs
            defaultValue="verdict"
            className="flex flex-1 flex-col overflow-hidden"
          >
            <TabsList className="mb-3 grid h-9 grid-cols-4 gap-1 rounded-full bg-neutral-100 p-1 dark:bg-neutral-900">
              <TabsTrigger
                value="verdict"
                className="rounded-full text-[11px] font-medium data-[state=active]:bg-white data-[state=active]:shadow-sm dark:data-[state=active]:bg-neutral-800"
              >
                Ruling
              </TabsTrigger>
              <TabsTrigger
                value="findings"
                className="rounded-full text-[11px] font-medium data-[state=active]:bg-white data-[state=active]:shadow-sm dark:data-[state=active]:bg-neutral-800"
              >
                Findings
              </TabsTrigger>
              <TabsTrigger
                value="exhibits"
                className="rounded-full text-[11px] font-medium data-[state=active]:bg-white data-[state=active]:shadow-sm dark:data-[state=active]:bg-neutral-800"
              >
                Exhibits
              </TabsTrigger>
              <TabsTrigger
                value="appeal"
                className="rounded-full text-[11px] font-medium data-[state=active]:bg-white data-[state=active]:shadow-sm dark:data-[state=active]:bg-neutral-800"
              >
                Appeal
              </TabsTrigger>
            </TabsList>

            {/* Ruling */}
            <TabsContent
              value="verdict"
              className="flex-1 space-y-3 overflow-y-auto pr-1"
            >
              {!hasVerdict ? (
                <div className="my-4 space-y-3 rounded-2xl border border-dashed border-neutral-200 p-6 text-center dark:border-neutral-800">
                  <Scale className="mx-auto h-5 w-5 text-neutral-400" />
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold">
                      The Judge is deliberating
                    </h3>
                    <p className="mx-auto max-w-xs text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                      The verdict, full reasoning, and ordered remedy appear
                      here as soon as the bench is done reading.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-3 rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
                    {sides && (
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
                        <span className="rounded-full bg-neutral-900 px-2.5 py-0.5 text-white dark:bg-neutral-100 dark:text-neutral-900">
                          ✓ {sides.winner} · right
                        </span>
                        <span className="rounded-full border border-neutral-200 px-2.5 py-0.5 text-neutral-400 line-through dark:border-neutral-800">
                          {sides.loser} · wrong
                        </span>
                      </div>
                    )}
                    <p className="text-sm font-semibold leading-snug tracking-tight">
                      &ldquo;{caseData.verdictHeadline}&rdquo;
                    </p>
                  </div>

                  {caseData.verdictReasoning && (
                    <div className="space-y-1.5 rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
                      <span className="block font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                        why
                      </span>
                      <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-neutral-800 dark:text-neutral-200">
                        {caseData.verdictReasoning}
                      </p>
                    </div>
                  )}

                  {caseData.goldenQuote && (
                    <div className="space-y-1 rounded-xl bg-neutral-50 p-3.5 dark:bg-neutral-900/60">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                        quote cited
                      </div>
                      <p className="text-xs italic leading-relaxed text-neutral-700 dark:text-neutral-300">
                        &ldquo;{caseData.goldenQuote}&rdquo;
                      </p>
                    </div>
                  )}

                  {caseData.orderedRemedy && (
                    <div className="space-y-1 rounded-xl bg-neutral-50 p-3.5 dark:bg-neutral-900/60">
                      <span className="block font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                        ordered remedy
                      </span>
                      <p className="text-xs font-medium leading-relaxed">
                        {caseData.orderedRemedy}
                      </p>
                    </div>
                  )}

                  <div className="flex gap-2 pt-1">
                    <Button
                      onClick={() => setCertificateOpen(true)}
                      className="h-9 flex-1 gap-1.5 rounded-full bg-neutral-900 text-xs font-medium text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
                    >
                      <Scale className="h-3.5 w-3.5" />
                      Verdict card
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleShareToWhatsApp}
                      className="h-9 flex-1 gap-1.5 rounded-full border-neutral-200 text-xs font-medium dark:border-neutral-800"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Share
                    </Button>
                  </div>
                </div>
              )}
            </TabsContent>

            {/* Findings */}
            <TabsContent
              value="findings"
              className="flex-1 space-y-3 overflow-y-auto pr-1"
            >
              {caseData.findings.length === 0 && caseData.research.length === 0 ? (
                <div className="space-y-2 px-4 py-10 text-center">
                  <Sparkles className="mx-auto h-5 w-5 text-neutral-400" />
                  <p className="text-sm font-medium">Noting findings of fact</p>
                  <p className="mx-auto max-w-xs text-xs text-neutral-500 dark:text-neutral-400">
                    Admissions, contradictions and receipts land here as the
                    Judge works through the chat.
                  </p>
                </div>
              ) : (
                <>
                  {caseData.findings.map((f) => (
                    <div
                      key={f.id}
                      className="space-y-1.5 rounded-xl border border-neutral-200 p-3.5 dark:border-neutral-800"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                        <span>
                          {f.findingType.replace("_", " ")} · {f.impact}
                        </span>
                        <span>re: {f.attributedTo}</span>
                      </div>

                      <p className="text-xs font-medium leading-snug">
                        {f.statement}
                      </p>

                      {f.quoteOrProof && (
                        <div className="rounded-lg bg-neutral-50 px-2.5 py-1.5 text-[11px] italic text-neutral-500 dark:bg-neutral-900/60 dark:text-neutral-400">
                          &ldquo;{f.quoteOrProof}&rdquo;
                        </div>
                      )}
                    </div>
                  ))}

                  {caseData.research.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                        <Globe className="h-3 w-3" />
                        <span>web fact-checks</span>
                      </div>
                      {caseData.research.map((r) => (
                        <div
                          key={r.id}
                          className="space-y-1.5 rounded-xl border border-neutral-200 p-3.5 dark:border-neutral-800"
                        >
                          <div className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                            {r.query}
                          </div>
                          <p className="text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
                            {r.factSummary}
                          </p>
                          {r.sourceUrl && /^https?:\/\//i.test(r.sourceUrl) && (
                            <a
                              href={r.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium underline underline-offset-4 hover:text-neutral-500"
                            >
                              {r.sourceTitle || "Source"}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </TabsContent>

            {/* Exhibits */}
            <TabsContent
              value="exhibits"
              className="flex-1 space-y-4 overflow-y-auto pr-1"
            >
              {caseData.rawCorrespondence && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                    <span>exhibit a · chat</span>
                    <span>{caseData.parsedMessages.length} msgs</span>
                  </div>
                  <WhatsAppTranscriptView
                    messages={caseData.parsedMessages}
                    rawText={caseData.rawCorrespondence}
                    partyAName={caseData.partyAName}
                    maxHeightClass="max-h-60"
                  />
                </div>
              )}

              {caseData.imageDataUrl && (
                <div className="space-y-1.5">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                    photo evidence
                  </span>
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-2 dark:border-neutral-800 dark:bg-neutral-900/40">
                    <img
                      src={caseData.imageDataUrl}
                      alt={caseData.imageCaption || "Case visual evidence"}
                      className="mx-auto max-h-56 w-auto rounded-lg object-contain"
                    />
                    {caseData.imageCaption && (
                      <p className="mt-1.5 text-center text-[11px] text-neutral-500 dark:text-neutral-400">
                        {caseData.imageCaption}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {caseData.exhibits
                .filter((ex) => ex.exhibitLabel !== "Exhibit A")
                .map((ex) => (
                  <div
                    key={ex.id}
                    className="space-y-1.5 rounded-xl border border-neutral-200 p-3.5 dark:border-neutral-800"
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                      <span>
                        {ex.exhibitLabel} · {ex.title}
                      </span>
                      <span>by {ex.submittedBy}</span>
                    </div>
                    {ex.content && (
                      <p className="whitespace-pre-wrap text-xs text-neutral-700 dark:text-neutral-300">
                        {ex.content}
                      </p>
                    )}
                    {ex.imageUrl && (
                      <img
                        src={ex.imageUrl}
                        alt={ex.title}
                        className="max-h-40 rounded-lg border border-neutral-200 object-contain dark:border-neutral-800"
                      />
                    )}
                  </div>
                ))}

              {canAddExhibit ? (
                <form
                  onSubmit={handleAddExhibit}
                  className="space-y-2.5 rounded-xl border border-neutral-200 bg-neutral-50/60 p-3.5 dark:border-neutral-800 dark:bg-neutral-900/40"
                >
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                    + submit receipt or photo
                  </span>
                  <Input
                    placeholder="Exhibit title (e.g. Uber receipt)"
                    value={exhibitTitle}
                    onChange={(e) => setExhibitTitle(e.target.value)}
                    className="h-9 rounded-xl border-neutral-200 bg-white text-xs dark:border-neutral-800 dark:bg-neutral-950"
                  />
                  <Textarea
                    placeholder="Paste extra messages or context…"
                    value={exhibitContent}
                    onChange={(e) => setExhibitContent(e.target.value)}
                    rows={2}
                    className="rounded-xl border-neutral-200 bg-white text-xs dark:border-neutral-800 dark:bg-neutral-950"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100">
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {exhibitImage ? "image attached" : "attach screenshot"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleImageFileSelect(e, setExhibitImage)
                        }
                      />
                    </label>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={submittingExhibit}
                      className="h-8 rounded-full bg-neutral-900 px-4 text-xs font-medium text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
                    >
                      {submittingExhibit ? "Filing…" : "File exhibit"}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="rounded-xl border border-dashed border-neutral-200 p-3.5 text-xs text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
                  Read-only docket view. Only the case petitioner can file additional exhibits.
                </div>
              )}
            </TabsContent>

            {/* Appeal */}
            <TabsContent
              value="appeal"
              className="flex-1 space-y-4 overflow-y-auto pr-1"
            >
              <div className="space-y-2 rounded-xl border border-neutral-200 p-3.5 dark:border-neutral-800">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                    summon {caseData.partyBName}
                  </span>
                  <span className="font-mono text-[11px]">
                    {caseData.appealCode}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                  Send them the summons link so they can enter the courtroom or
                  file a counter-appeal below.
                </p>
                <div className="flex gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleShareToWhatsApp}
                    className="h-8 flex-1 gap-1.5 rounded-full bg-neutral-900 text-xs font-medium text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    WhatsApp
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopySummons}
                    className="h-8 gap-1 rounded-full border-neutral-200 px-3 text-xs font-medium dark:border-neutral-800"
                  >
                    <Copy className="h-3 w-3" />
                    Copy link
                  </Button>
                </div>
              </div>

              {canSubmitAppeal ? (
                <form
                  onSubmit={handleSubmitAppeal}
                  className="space-y-3 rounded-xl border border-neutral-200 p-4 dark:border-neutral-800"
                >
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-3.5 w-3.5 text-neutral-400" />
                    <h4 className="text-sm font-semibold">
                      Counter-appeal ({caseData.partyBName})
                    </h4>
                  </div>
                  <p className="text-[11px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                    Presenting the other side? The Judge reviews your appeal and
                    either upholds or overturns the verdict.
                  </p>

                  <Input
                    placeholder={`Your name (e.g. ${caseData.partyBName})`}
                    value={appellantName}
                    onChange={(e) => setAppellantName(e.target.value)}
                    className="h-9 rounded-xl border-neutral-200 text-xs dark:border-neutral-800"
                  />

                  <Textarea
                    placeholder="Your defense, missing context, or the rest of the thread they left out…"
                    value={appealTestimony}
                    onChange={(e) => setAppealTestimony(e.target.value)}
                    rows={4}
                    className="rounded-xl border-neutral-200 text-xs dark:border-neutral-800"
                  />

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100">
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {appealImage ? "proof attached" : "attach proof"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageFileSelect(e, setAppealImage)}
                      />
                    </label>

                    <Button
                      type="submit"
                      size="sm"
                      disabled={submittingAppeal}
                      className="h-9 gap-1.5 rounded-full bg-neutral-900 px-4 text-xs font-medium text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
                    >
                      {submittingAppeal ? "Submitting…" : "File appeal"}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="rounded-xl border border-dashed border-neutral-200 p-4 text-xs text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
                  Counter-appeals require the official summons link from the case creator.
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <VerdictCertificateModal
        open={certificateOpen}
        onOpenChange={setCertificateOpen}
        caseData={caseData}
      />
    </div>
  );
}
