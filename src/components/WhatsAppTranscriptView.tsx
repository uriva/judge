"use client";

import type { ParsedChatMessage } from "@/lib/whatsapp-parser";

interface WhatsAppTranscriptViewProps {
  messages: ParsedChatMessage[];
  rawText?: string;
  partyAName?: string;
  maxHeightClass?: string;
}

export function WhatsAppTranscriptView({
  messages,
  rawText,
  partyAName,
  maxHeightClass = "max-h-72",
}: WhatsAppTranscriptViewProps) {
  if ((!messages || messages.length === 0) && !rawText) {
    return null;
  }

  // Fallback for unstructured text
  if (!messages || messages.length < 2) {
    return (
      <div
        className={`overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-3.5 dark:border-neutral-800 dark:bg-neutral-950 ${maxHeightClass}`}
      >
        <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-neutral-400">
          Submitted correspondence
        </div>
        <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
          {rawText}
        </pre>
      </div>
    );
  }

  const firstSpeaker = partyAName || messages[0]?.sender;

  return (
    <div
      className={`space-y-2 overflow-y-auto rounded-2xl border border-neutral-200 bg-neutral-50/60 p-3.5 dark:border-neutral-800 dark:bg-neutral-900/40 ${maxHeightClass}`}
    >
      <div className="flex items-center justify-between border-b border-neutral-200/70 pb-1.5 font-mono text-[10px] uppercase tracking-wider text-neutral-400 dark:border-neutral-800">
        <span>Evidence transcript</span>
        <span>{messages.length} messages</span>
      </div>

      <div className="space-y-2 pt-1">
        {messages.map((msg) => {
          const isPartyA =
            msg.sender.toLowerCase() === firstSpeaker?.toLowerCase();

          return (
            <div
              key={msg.id}
              className={`flex ${isPartyA ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] space-y-0.5 rounded-2xl px-3.5 py-2 text-xs ${
                  isPartyA
                    ? "bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900"
                    : "bg-white text-neutral-900 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-100 dark:ring-neutral-800"
                }`}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[11px] font-medium">{msg.sender}</span>
                  {msg.timestamp && (
                    <span className="font-mono text-[9px] opacity-50">
                      {msg.timestamp}
                    </span>
                  )}
                </div>
                <p className="whitespace-pre-wrap leading-snug">{msg.text}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
