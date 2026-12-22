import type { RemoteTool } from "./judge-tools";

const P2B_API_URL = "https://api.prompt2bot.com/api";

type P2bResult = { success: boolean; error?: string };

const callP2bEndpoint = async <TResult>(
  endpoint: string,
  payload: Record<string, unknown>,
): Promise<TResult> => {
  const res = await fetch(P2B_API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint, payload }),
  });
  if (!res.ok) {
    throw new Error(`prompt2bot API error (${res.status}): ${await res.text().catch(() => "")}`);
  }
  return (await res.json()) as TResult;
};

export const setPrompt = (params: {
  apiToken?: string;
  botId?: string;
  secret?: string;
  prompt: string;
}): Promise<P2bResult> => callP2bEndpoint("set-prompt", params);

export const setCustomTools = (params: {
  apiToken?: string;
  botId?: string;
  secret?: string;
  tools: RemoteTool[];
  skills?: unknown[];
}): Promise<P2bResult> => callP2bEndpoint("set-custom-tools", params);

export const injectContext = (params: {
  secret?: string;
  apiToken?: string;
  botId?: string;
  context: string;
  preferredNetwork: string;
  targetConversationId: string;
  attachments?: Array<{
    kind: "inline";
    mimeType: string;
    dataBase64: string;
    caption?: string;
  }>;
}): Promise<P2bResult> => callP2bEndpoint("inject-context", params);
