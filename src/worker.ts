import { GET as handleListCases, POST as handleCreateCase } from "./app/api/cases/route";
import { GET as handleGetCase, PATCH as handlePatchCase } from "./app/api/cases/[id]/route";
import { POST as handleAiTool } from "./app/api/ai_tools/[tool]/route";
import {
  getCaseByAppealCode,
  getCaseById,
  setD1Database,
  type CaseRecord,
  type D1Database,
} from "./lib/db";
import type { NextRequest } from "next/server";

type AssetFetcher = {
  fetch: (req: Request) => Promise<Response>;
};

type WorkerEnv = Record<string, string | AssetFetcher | D1Database | undefined> & {
  ASSETS?: AssetFetcher;
  DB?: D1Database;
};

const syncEnv = (env: WorkerEnv) => {
  const g = globalThis as unknown as { process?: { env?: Record<string, string> } };
  g.process ??= { env: {} };
  g.process.env ??= {};
  for (const [k, v] of Object.entries(env)) {
    if (typeof v === "string") {
      g.process.env[k] = v;
    }
  }
  if (env.DB) {
    setD1Database(env.DB);
  }
};

const escapeXml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const truncate = (s: string, max: number) =>
  s.length > max ? `${s.slice(0, max - 3)}...` : s;

const wrapLines = (text: string, maxChars: number, maxLines: number): string[] => {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      current = next;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(truncate(current, maxChars));
  }
  return lines;
};

async function renderOgSvg(url: URL): Promise<Response> {
  const id = url.searchParams.get("id");

  let caseNumber = "SUPREME DIGITAL TRIBUNAL";
  let title = "Paste a WhatsApp Chat or Photo. Get an Official AI Verdict.";
  let partyA = "Party A";
  let partyB = "Party B";
  let faultA = 50;
  let faultB = 50;
  let headline =
    "Instant, decisive rulings on group chat drama, bill splits, roommate crimes & real-world disputes.";
  let hasVerdict = false;
  let winner = "";

  if (id) {
    try {
      const c =
        (await getCaseById(id)) ||
        (id.length <= 8 ? await getCaseByAppealCode(id) : null);
      if (c) {
        caseNumber = c.caseNumber;
        title = c.title;
        partyA = c.partyAName;
        partyB = c.partyBName;
        if (c.verdictHeadline) {
          hasVerdict = true;
          headline = `"${c.verdictHeadline}"`;
          faultA = c.faultPctA ?? 50;
          faultB = c.faultPctB ?? 50;
          winner = c.verdictWinner || "";
        } else {
          headline = c.summary;
        }
      }
    } catch {
      // fallback to default OG card
    }
  }

  const titleLines = wrapLines(title, 34, 2);
  const headlineLines = wrapLines(headline, 62, 2);
  const barWidth = 1016;
  const barAWidth = Math.round((barWidth * faultA) / 100);

  const footerSection = hasVerdict
    ? `<rect x="64" y="438" width="1072" height="122" rx="14" fill="#1B1916" stroke="#332E26" stroke-width="1"/>
  <text x="92" y="482" font-family="system-ui, sans-serif" font-size="22" font-weight="700" fill="#F87171">${escapeXml(partyA)}: ${faultA}% Fault</text>
  <text x="600" y="482" text-anchor="middle" font-family="system-ui, sans-serif" font-size="22" font-weight="700" fill="#D4AF37">Prevailing: ${escapeXml(truncate(winner, 24))}</text>
  <text x="1108" y="482" text-anchor="end" font-family="system-ui, sans-serif" font-size="22" font-weight="700" fill="#60A5FA">${escapeXml(partyB)}: ${faultB}% Fault</text>
  <rect x="92" y="510" width="${barWidth}" height="18" rx="9" fill="#2563EB"/>
  <rect x="92" y="510" width="${barAWidth}" height="18" rx="9" fill="#C8322B"/>`
    : `<line x1="64" y1="500" x2="1136" y2="500" stroke="#2E2922" stroke-width="1"/>
  <text x="64" y="544" font-family="system-ui, sans-serif" font-size="22" fill="#A39B8B">Paste WhatsApp Chat • Upload Photo Evidence • Live Cross-Examination</text>
  <text x="1136" y="544" text-anchor="end" font-family="system-ui, sans-serif" font-size="22" font-weight="700" fill="#D4AF37">judge.uriv.me</text>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#11100E"/>
  <rect x="6" y="6" width="1188" height="618" fill="none" stroke="#2A251E" stroke-width="12"/>
  <rect x="64" y="56" width="${hasVerdict ? 250 : 210}" height="42" rx="6" fill="#C8322B"/>
  <text x="${hasVerdict ? 189 : 169}" y="84" text-anchor="middle" font-family="system-ui, sans-serif" font-size="18" font-weight="800" letter-spacing="2" fill="#FFFFFF">${hasVerdict ? "OFFICIAL VERDICT" : "DOCKET FILED"}</text>
  <text x="${hasVerdict ? 334 : 294}" y="84" font-family="ui-monospace, monospace" font-size="21" letter-spacing="1.5" fill="#D4AF37">${escapeXml(caseNumber)}</text>
  <text x="1136" y="84" text-anchor="end" font-family="Georgia, serif" font-size="24" font-weight="700" fill="#D4AF37">THE HONORABLE JUDGE</text>
  ${titleLines
    .map(
      (line, i) =>
        `<text x="64" y="${210 + i * 62}" font-family="Georgia, serif" font-size="50" font-weight="800" fill="#F6F1E6">${escapeXml(line)}</text>`
    )
    .join("\n  ")}
  ${headlineLines
    .map(
      (line, i) =>
        `<text x="64" y="${342 + i * 38}" font-family="Georgia, serif" font-size="26" ${hasVerdict ? 'font-style="italic"' : ""} fill="${hasVerdict ? "#E9C46A" : "#B8B0A2"}">${escapeXml(line)}</text>`
    )
    .join("\n  ")}
  ${footerSection}
</svg>`;

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=60",
    },
  });
}

function injectCaseMetadata(html: string, c: CaseRecord, origin: string): string {
  const title = c.verdictHeadline
    ? `Verdict (${c.caseNumber}): ${c.title} — THE JUDGE`
    : `${c.caseNumber}: ${c.title} — THE JUDGE`;
  const description = c.verdictHeadline
    ? `Ruling: "${c.verdictHeadline}" (${c.partyAName} ${c.faultPctA ?? 50}% Fault vs. ${c.partyBName} ${c.faultPctB ?? 50}% Fault)`
    : c.summary;
  const ogImage = `${origin}/api/og?id=${encodeURIComponent(c.id)}`;

  const escTitle = escapeXml(title);
  const escDesc = escapeXml(description);
  const escImg = escapeXml(ogImage);

  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${escTitle}</title>`)
    .replace(
      /<meta name="description" content="[^"]*"\/>/,
      `<meta name="description" content="${escDesc}"/>`
    )
    .replace(
      /<meta property="og:title" content="[^"]*"\/>/,
      `<meta property="og:title" content="${escTitle}"/>`
    )
    .replace(
      /<meta property="og:description" content="[^"]*"\/>/,
      `<meta property="og:description" content="${escDesc}"/>`
    )
    .replace(
      /<meta property="og:image" content="[^"]*"\/>/,
      `<meta property="og:image" content="${escImg}"/>`
    )
    .replace(
      /<meta name="twitter:title" content="[^"]*"\/>/,
      `<meta name="twitter:title" content="${escTitle}"/>`
    )
    .replace(
      /<meta name="twitter:description" content="[^"]*"\/>/,
      `<meta name="twitter:description" content="${escDesc}"/>`
    )
    .replace(
      /<meta name="twitter:image" content="[^"]*"\/>/,
      `<meta name="twitter:image" content="${escImg}"/>`
    );
}

function toNextRequest(req: Request, url: URL): NextRequest {
  return Object.assign(req, { nextUrl: url }) as unknown as NextRequest;
}

export const worker = {
  fetch: async (req: Request, env: WorkerEnv) => {
    syncEnv(env);
    const url = new URL(req.url);

    // /api/cases
    if (url.pathname === "/api/cases") {
      if (req.method === "GET") {
        return await handleListCases(toNextRequest(req, url));
      }
      if (req.method === "POST") {
        return await handleCreateCase(toNextRequest(req, url));
      }
    }

    // /api/cases/:id
    const caseApiMatch = url.pathname.match(/^\/api\/cases\/([^/]+)$/);
    if (caseApiMatch) {
      const id = decodeURIComponent(caseApiMatch[1]);
      if (req.method === "GET") {
        return await handleGetCase(toNextRequest(req, url), {
          params: Promise.resolve({ id }),
        });
      }
      if (req.method === "PATCH") {
        return await handlePatchCase(toNextRequest(req, url), {
          params: Promise.resolve({ id }),
        });
      }
    }

    // /api/ai_tools/:tool
    const toolMatch = url.pathname.match(/^\/api\/ai_tools\/([^/]+)$/);
    if (toolMatch && req.method === "POST") {
      const tool = decodeURIComponent(toolMatch[1]);
      return await handleAiTool(toNextRequest(req, url), {
        params: Promise.resolve({ tool }),
      });
    }

    // /api/og
    if (url.pathname === "/api/og" && req.method === "GET") {
      return await renderOgSvg(url);
    }

    if (env.ASSETS) {
      // Static RSC payload files for dynamic /case/:id routes
      const caseRscTxtMatch = url.pathname.match(/^\/case\/([^/]+)\.txt$/);
      if (caseRscTxtMatch && req.method === "GET") {
        const res = await env.ASSETS.fetch(new Request(new URL("/case/_.txt", url), req));
        if (res.ok) return res;
      }
      const caseRscSubMatch = url.pathname.match(/^\/case\/([^/]+)\/(.+)$/);
      if (caseRscSubMatch && req.method === "GET") {
        const res = await env.ASSETS.fetch(
          new Request(new URL(`/case/_/${caseRscSubMatch[2]}`, url), req)
        );
        if (res.ok) return res;
      }

      // Dynamic /case/:id page -> serve statically exported /case/_ shell with dynamic OG tags
      const casePageMatch = url.pathname.match(/^\/case\/([^/]+)\/?$/);
      if (casePageMatch && (req.method === "GET" || req.method === "HEAD")) {
        const res = await env.ASSETS.fetch(new Request(new URL("/case/_", url), req));
        if (res.ok) {
          const caseIdOrCode = decodeURIComponent(casePageMatch[1]);
          if (caseIdOrCode !== "_" && req.method === "GET") {
            try {
              const caseRecord =
                (await getCaseById(caseIdOrCode)) ||
                (caseIdOrCode.length <= 8
                  ? await getCaseByAppealCode(caseIdOrCode)
                  : null);
              if (caseRecord) {
                const html = await res.text();
                const patchedHtml = injectCaseMetadata(html, caseRecord, url.origin);
                const headers = new Headers(res.headers);
                headers.delete("content-length");
                return new Response(patchedHtml, {
                  status: res.status,
                  headers,
                });
              }
            } catch {
              // fall through to unmodified static shell
            }
          }
          return res;
        }
      }

      return await env.ASSETS.fetch(req);
    }

    return new Response("Not Found", { status: 404 });
  },
};

export default worker;
