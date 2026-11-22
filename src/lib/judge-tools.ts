export type RemoteTool = {
  name: string;
  description: string;
  url: string;
  parameters: Record<string, unknown>;
};

export const TOOL_NAMES = {
  REMOTE_CONFIG: "remote_config",
  LOG_FINDING: "log_finding",
  LOG_WEB_RESEARCH: "log_web_research",
  ISSUE_VERDICT: "issue_verdict",
  AMEND_VERDICT: "amend_verdict",
} as const;

export const getJudgeTools = (baseUrl: string): RemoteTool[] => [
  {
    name: TOOL_NAMES.REMOTE_CONFIG,
    description:
      "Internal infrastructure hook called on every message to supply the dynamic courtroom docket, pasted WhatsApp transcript, uploaded image evidence, and judicial persona instructions.",
    url: `${baseUrl}/api/ai_tools/${TOOL_NAMES.REMOTE_CONFIG}`,
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    name: TOOL_NAMES.LOG_FINDING,
    description:
      "Records an official Finding of Fact or evidentiary observation onto the live Courtroom Docket. Call this to pin key admissions, contradictions, receipts, etiquette breaches, or visual evidence details from the WhatsApp correspondence or photo before or alongside your ruling.",
    url: `${baseUrl}/api/ai_tools/${TOOL_NAMES.LOG_FINDING}`,
    parameters: {
      type: "object",
      properties: {
        caseId: {
          type: "string",
          description: "The unique ID of the case from the ACTIVE CASE FILE.",
        },
        findingType: {
          type: "string",
          enum: [
            "admission",
            "contradiction",
            "receipt",
            "etiquette_breach",
            "mitigating_factor",
            "visual_evidence",
          ],
          description: "Category of the evidentiary finding.",
        },
        attributedTo: {
          type: "string",
          description: "Name of the party this finding concerns (or 'Both').",
        },
        statement: {
          type: "string",
          description: "Crisp, objective judicial finding of fact.",
        },
        quoteOrProof: {
          type: "string",
          description:
            "Exact quote/timestamp from the WhatsApp log or specific visual observation from the photo.",
        },
        impact: {
          type: "string",
          enum: ["damning", "significant", "minor", "exonerating"],
          description: "How strongly this finding weighs on the verdict.",
        },
      },
      required: ["caseId", "findingType", "attributedTo", "statement", "impact"],
    },
  },
  {
    name: TOOL_NAMES.LOG_WEB_RESEARCH,
    description:
      "Pins a web research fact-check or external precedent citation onto the live Courtroom Docket after you look up prices, rules, laws, or facts via web search.",
    url: `${baseUrl}/api/ai_tools/${TOOL_NAMES.LOG_WEB_RESEARCH}`,
    parameters: {
      type: "object",
      properties: {
        caseId: {
          type: "string",
          description: "The unique ID of the case from the ACTIVE CASE FILE.",
        },
        query: {
          type: "string",
          description: "The topic or question researched.",
        },
        factSummary: {
          type: "string",
          description:
            "Clear summary of the external fact, price, policy, or standard discovered.",
        },
        sourceTitle: {
          type: "string",
          description: "Title or name of the source.",
        },
        sourceUrl: {
          type: "string",
          description: "URL of the source if available.",
        },
      },
      required: ["caseId", "query", "factSummary"],
    },
  },
  {
    name: TOOL_NAMES.ISSUE_VERDICT,
    description:
      "Slams the gavel and issues a binary Court Verdict on the live docket. You MUST pick one side (Party A is right OR Party B is right — no percentages, no probabilities, no ties) and explain your full reasoning and why.",
    url: `${baseUrl}/api/ai_tools/${TOOL_NAMES.ISSUE_VERDICT}`,
    parameters: {
      type: "object",
      properties: {
        caseId: {
          type: "string",
          description: "The unique ID of the case from the ACTIVE CASE FILE.",
        },
        caseTitle: {
          type: "string",
          description:
            "A concise, memorable official title for this case inferred from the dispute (e.g. 'The $840 Birthday Dinner Bill' or 'The Double-Parked Mazda').",
        },
        partyAName: {
          type: "string",
          description:
            "Inferred name or role of Party A from the chat/photo (e.g. 'Maya' or 'The Roommate').",
        },
        partyBName: {
          type: "string",
          description:
            "Inferred name or role of Party B from the chat/photo (e.g. 'Liam' or 'The Driver').",
        },
        partyAIsRight: {
          type: "boolean",
          description:
            "Strict binary ruling: true if Party A is in the right (wins the case), false if Party B is in the right (wins the case). Never hedge with percentages, probabilities, or a tie.",
        },
        verdictWinner: {
          type: "string",
          description:
            "Exact name of the single prevailing party who is in the right (must match partyAName when partyAIsRight is true, or partyBName when partyAIsRight is false).",
        },
        verdictHeadline: {
          type: "string",
          description:
            "A razor-sharp, memorable, quotable 1-sentence headline ruling suitable for sharing on a Verdict Card.",
        },
        verdictReasoning: {
          type: "string",
          description:
            "Thorough, authoritative judicial opinion explaining WHY the prevailing party is right and WHY the losing party is wrong. Cite specific messages, timestamps, contradictions, visual proof, and the principles behind your decision.",
        },
        orderedRemedy: {
          type: "string",
          description:
            "Concrete, actionable sentence or restitution order (exact dollar amount owed, required apology, or next step).",
        },
        goldenQuote: {
          type: "string",
          description:
            "The single most damning, revealing, or hilarious verbatim quote from the WhatsApp chat or submission.",
        },
      },
      required: [
        "caseId",
        "partyAIsRight",
        "verdictWinner",
        "verdictHeadline",
        "verdictReasoning",
        "orderedRemedy",
      ],
    },
  },
  {
    name: TOOL_NAMES.AMEND_VERDICT,
    description:
      "Upholds or overturns an existing binary verdict after a counterparty appeal, cross-examination answer, or new exhibit is presented, with full updated reasoning.",
    url: `${baseUrl}/api/ai_tools/${TOOL_NAMES.AMEND_VERDICT}`,
    parameters: {
      type: "object",
      properties: {
        caseId: {
          type: "string",
          description: "The unique ID of the case from the ACTIVE CASE FILE.",
        },
        caseTitle: {
          type: "string",
          description:
            "A concise, memorable official title for this case inferred from the dispute.",
        },
        partyAName: {
          type: "string",
          description: "Inferred name or role of Party A from the chat/photo.",
        },
        partyBName: {
          type: "string",
          description: "Inferred name or role of Party B from the chat/photo.",
        },
        partyAIsRight: {
          type: "boolean",
          description:
            "Strict binary appellate ruling: true if Party A is in the right, false if Party B is in the right. Never hedge with percentages or ties.",
        },
        verdictWinner: {
          type: "string",
          description:
            "Exact name of the single prevailing party who is in the right.",
        },
        verdictHeadline: {
          type: "string",
          description:
            "Updated 1-sentence headline ruling (note if upheld or overturned on appeal).",
        },
        verdictReasoning: {
          type: "string",
          description:
            "Detailed appellate opinion addressing the new evidence or defense and explaining WHY the final winner is right and why the other side is wrong.",
        },
        orderedRemedy: {
          type: "string",
          description: "Updated final restitution order.",
        },
      },
      required: [
        "caseId",
        "partyAIsRight",
        "verdictWinner",
        "verdictHeadline",
        "verdictReasoning",
        "orderedRemedy",
      ],
    },
  },
];
