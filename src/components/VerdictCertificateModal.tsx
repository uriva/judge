"use client";

import { getVerdictSides, type CaseRecord } from "@/lib/db";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Share2, Printer, Copy, Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface VerdictCertificateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  caseData: CaseRecord;
}

export function VerdictCertificateModal({
  open,
  onOpenChange,
  caseData,
}: VerdictCertificateModalProps) {
  const [copied, setCopied] = useState(false);

  const sides = getVerdictSides(caseData);

  const caseUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/case/${caseData.id}`
      : `https://judge.uriv.me/case/${caseData.id}`;

  const handleCopyVerdictLink = () => {
    navigator.clipboard.writeText(caseUrl);
    setCopied(true);
    toast.success("Verdict link copied");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleWhatsAppShare = () => {
    const rulingLine = sides
      ? `✓ *Right:* ${sides.winner}\n✕ *Wrong:* ${sides.loser}`
      : `✓ *Right:* ${caseData.verdictWinner}`;
    const shareText = `⚖️ *OFFICIAL AI COURT VERDICT (${caseData.caseNumber})*\n*${caseData.title}*\n\n${rulingLine}\n\n💬 *Ruling:* "${caseData.verdictHeadline}"\n📜 *Order:* ${caseData.orderedRemedy}\n\n👉 Read the full reasoning or file an appeal (Code: ${caseData.appealCode}):\n${caseUrl}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(shareText)}`,
      "_blank"
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl overflow-hidden rounded-2xl border border-neutral-200 bg-white p-0 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="max-h-[88vh] space-y-6 overflow-y-auto p-6 sm:p-8">
          {/* Header */}
          <DialogHeader className="space-y-2 border-b border-neutral-100 pb-5 text-center dark:border-neutral-900">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-neutral-400">
              <span>{caseData.caseNumber}</span>
              <span>
                {caseData.status === "final_verdict"
                  ? "final appellate decree"
                  : "official verdict"}
              </span>
              <span>code {caseData.appealCode}</span>
            </div>

            <DialogTitle className="pt-1 text-xl font-semibold tracking-tight sm:text-2xl">
              {caseData.partyAName}
              <span className="px-1.5 font-normal text-neutral-400">v.</span>
              {caseData.partyBName}
            </DialogTitle>
            <p className="text-xs text-neutral-400">{caseData.title}</p>
          </DialogHeader>

          {/* Binary Verdict + Headline */}
          <div className="space-y-3 rounded-2xl bg-neutral-50 p-5 dark:bg-neutral-900/60">
            {sides && (
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider">
                <span className="rounded-full bg-neutral-900 px-3 py-1 text-white dark:bg-neutral-100 dark:text-neutral-900">
                  ✓ {sides.winner} · right
                </span>
                <span className="rounded-full border border-neutral-200 px-3 py-1 text-neutral-400 line-through dark:border-neutral-800">
                  {sides.loser} · wrong
                </span>
              </div>
            )}
            <p className="text-base font-semibold leading-snug tracking-tight sm:text-lg">
              &ldquo;{caseData.verdictHeadline}&rdquo;
            </p>
          </div>

          {/* Reasoning */}
          {caseData.verdictReasoning && (
            <div className="space-y-2">
              <h4 className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                why the court ruled this way
              </h4>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                {caseData.verdictReasoning}
              </p>
            </div>
          )}

          {/* Quote */}
          {caseData.goldenQuote && (
            <div className="space-y-1 rounded-2xl bg-neutral-50 p-4 dark:bg-neutral-900/60">
              <div className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                quote cited
              </div>
              <p className="text-xs italic leading-relaxed text-neutral-700 dark:text-neutral-300">
                &ldquo;{caseData.goldenQuote}&rdquo;
              </p>
            </div>
          )}

          {/* Remedy */}
          {caseData.orderedRemedy && (
            <div className="space-y-1.5 rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
              <div className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                ordered remedy
              </div>
              <p className="text-xs font-medium leading-relaxed sm:text-sm">
                {caseData.orderedRemedy}
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-neutral-100 pt-4 dark:border-neutral-900">
            <Button
              onClick={handleWhatsAppShare}
              className="h-10 min-w-[190px] flex-1 gap-2 rounded-full bg-neutral-900 text-xs font-medium text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
            >
              <Share2 className="h-4 w-4" />
              Send to WhatsApp
            </Button>

            <Button
              variant="outline"
              onClick={handleCopyVerdictLink}
              className="h-10 gap-1.5 rounded-full border-neutral-200 px-4 text-xs font-medium dark:border-neutral-800"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied" : "Copy link"}
            </Button>

            <Button
              variant="ghost"
              onClick={() => window.print()}
              className="h-10 gap-1.5 rounded-full px-4 text-xs font-medium"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
