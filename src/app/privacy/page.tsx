import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Privacy Policy — The Judge",
  description:
    "How The Judge (judge.uriv.me) collects, processes, stores, and deletes case submissions, transcripts, and screenshots.",
};

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <Navbar showNewCaseButton />

      <main className="mx-auto w-full max-w-xl flex-1 space-y-8 px-6 py-12 sm:py-16">
        <header className="space-y-2 border-b border-neutral-100 pb-6 dark:border-neutral-900">
          <p className="font-mono text-[11px] uppercase tracking-wider text-neutral-400">
            Last Updated: November 25, 2026
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">
            Privacy Policy
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            This Privacy Policy explains how The Judge (
            <span className="font-mono text-xs">judge.uriv.me</span>) handles
            information submitted to the service.
          </p>
        </header>

        <div className="space-y-6 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
              1. Information We Collect
            </h2>
            <p>
              The Judge does not require account registration. When you file a
              case or participate in a courtroom session, we collect and store:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">
                  Case submissions and evidence:
                </strong>{" "}
                case titles, party names, case summaries, uploaded or pasted
                WhatsApp chat transcripts, uploaded screenshots (stored as
                encoded image data), findings, appeal arguments, and generated
                verdicts.
              </li>
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">
                  Courtroom messages:
                </strong>{" "}
                messages exchanged with the AI Judge and other participants
                inside a case conversation.
              </li>
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">
                  Browser-stored identifiers:
                </strong>{" "}
                pseudonymous cryptographic credentials, public signing keys,
                local case IDs, and conversation identifiers saved in your
                browser&apos;s <code className="font-mono text-xs">localStorage</code>{" "}
                so you can return to your cases without creating an account.
              </li>
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">
                  Standard server logs:
                </strong>{" "}
                basic request metadata (such as IP address, timestamps, and
                error diagnostics) processed by our hosting infrastructure for
                reliability and abuse prevention.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
              2. Default Public Case Visibility
            </h2>
            <p>
              Cases filed on The Judge are created with public visibility
              enabled by default (
              <code className="font-mono text-xs">is_public = 1</code>). Public
              cases—including party names, case titles, summaries, verdicts, and
              accessible courtroom content—may appear on the public docket and
              be viewed by anyone with the case URL or appeal code. Do not
              submit private, sensitive, or personally identifying details you
              do not want made public.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
              3. How We Store &amp; Process Data (Third-Party Services)
            </h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">
                  Cloudflare Workers &amp; Cloudflare D1:
                </strong>{" "}
                hosts the application and stores case records, summaries,
                uploaded WhatsApp transcripts, screenshots, verdicts, and
                public-key references in Cloudflare D1.
              </li>
              <li>
                <strong className="text-neutral-900 dark:text-neutral-100">
                  Prompt2Bot &amp; Alice&amp;Bot:
                </strong>{" "}
                power courtroom messaging and AI Judge deliberation. Case
                briefs, transcripts, screenshots, and courtroom chat messages
                are transmitted to Prompt2Bot and Alice&amp;Bot (and their
                underlying AI model providers) to generate rulings and responses.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
              4. Browser Storage (localStorage)
            </h2>
            <p>
              We use browser <code className="font-mono text-xs">localStorage</code>{" "}
              (not third-party ad trackers) to keep your pseudonymous Alice&amp;Bot
              signing credentials, your list of filed case IDs, and case
              conversation mappings. Clearing your browser site data removes
              these local credentials and may disconnect you from resuming a
              case as the original participant.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
              5. Third-Party Information in Uploads
            </h2>
            <p>
              WhatsApp transcripts and screenshots often contain names, phone
              numbers, profile photos, or statements of other people. Submitters
              are responsible for ensuring they have the legal right and consent
              to share any third-party content and for redacting sensitive
              personal details before uploading.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
              6. Data Retention &amp; Deletion Requests
            </h2>
            <p>
              Case records remain stored in Cloudflare D1 until removed. If you
              filed a case, or if you appear in a transcript or screenshot
              submitted by someone else, you may request removal or deletion by
              contacting the operator via{" "}
              <a
                href="https://uriv.me"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 hover:text-neutral-950 dark:hover:text-neutral-50"
              >
                uriv.me
              </a>{" "}
              with the case link, case number, or appeal code. We will review
              and process valid deletion requests promptly.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
              7. Age Requirement
            </h2>
            <p>
              The Judge is intended strictly for individuals aged 18 and older.
              We do not knowingly collect personal information from anyone under
              18. If you believe content involving a minor was submitted,
              contact the operator via{" "}
              <a
                href="https://uriv.me"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 hover:text-neutral-950 dark:hover:text-neutral-50"
              >
                uriv.me
              </a>{" "}
              for immediate removal.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
              8. Changes &amp; Contact
            </h2>
            <p>
              We may update this Privacy Policy as the service evolves. Material
              updates will be reflected by the &ldquo;Last Updated&rdquo; date
              above. For questions or privacy requests, contact the operator via{" "}
              <a
                href="https://uriv.me"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 hover:text-neutral-950 dark:hover:text-neutral-50"
              >
                uriv.me
              </a>
              .
            </p>
          </section>
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-xl flex-wrap items-center justify-between gap-3 px-6 pb-8 text-xs text-neutral-400">
        <div className="flex items-center gap-4">
          <Link href="/" className="hover:text-neutral-700 dark:hover:text-neutral-200">
            Home
          </Link>
          <Link href="/privacy" className="text-neutral-700 dark:text-neutral-200">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-neutral-700 dark:hover:text-neutral-200">
            Terms
          </Link>
        </div>
        <span className="font-mono text-[11px]">judge.uriv.me</span>
      </footer>
    </div>
  );
}
