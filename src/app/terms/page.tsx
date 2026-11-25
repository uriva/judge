import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Terms of Service — The Judge",
  description:
    "Terms of Service and disclaimers for The Judge (judge.uriv.me).",
};

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <Navbar showNewCaseButton />

      <main className="mx-auto w-full max-w-xl flex-1 space-y-8 px-6 py-12 sm:py-16">
        <header className="space-y-2 border-b border-neutral-100 pb-6 dark:border-neutral-900">
          <p className="font-mono text-[11px] uppercase tracking-wider text-neutral-400">
            Last Updated: November 25, 2026
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">
            Terms of Service
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            By accessing or using The Judge (
            <span className="font-mono text-xs">judge.uriv.me</span>), you agree
            to these Terms of Service.
          </p>
        </header>

        <div className="space-y-6 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
              1. Entertainment Only — Not a Real Court or Legal Advice
            </h2>
            <p>
              The Judge is an AI-powered entertainment and discussion tool. It
              is <strong className="text-neutral-900 dark:text-neutral-100">not</strong>{" "}
              a court of law, tribunal, arbitrator, mediator, or law firm, and
              its outputs do not constitute legal advice, legal representation,
              or a legally binding judgment or award. Using The Judge does not
              create an attorney-client or fiduciary relationship. Do not rely
              on AI verdicts for legal, financial, medical, employment, or
              safety decisions; consult a qualified licensed professional for
              real disputes.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
              2. Eligibility (18+ Only)
            </h2>
            <p>
              You must be at least 18 years old and legally able to enter into
              these Terms to use The Judge. By submitting content, you represent
              that you are 18 or older.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
              3. User Content &amp; Third-Party Rights Warranty
            </h2>
            <p>
              You retain ownership of the text and images you submit, and you
              grant The Judge a non-exclusive, worldwide license to store,
              display (including on the public docket), and process your
              submissions through our infrastructure and AI providers
              (Cloudflare D1, Prompt2Bot, and Alice&amp;Bot) to operate the
              service.
            </p>
            <p>
              You represent and warrant that you have all necessary rights,
              permissions, and consents to upload any third-party WhatsApp
              transcripts, messages, names, or screenshots you submit, and that
              your submission does not violate anyone&apos;s privacy,
              confidentiality, wiretapping/eavesdropping, publicity, or
              intellectual property rights.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
              4. Public Visibility &amp; Acceptable Use
            </h2>
            <p>
              Cases are publicly visible by default (
              <code className="font-mono text-xs">is_public = 1</code>) and
              accessible via shareable links and the public docket. You agree
              not to submit:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Doxxing material, private contact numbers/addresses, financial
                account data, medical records, or government IDs.
              </li>
              <li>
                Harassing, defamatory, hateful, threatening, non-consensual
                intimate, or otherwise unlawful content.
              </li>
              <li>
                Content depicting or involving minors, or automated spam/abuse
                of the API or AI endpoints.
              </li>
            </ul>
            <p>
              We may remove any case or restrict access at any time without
              notice, and will respond to removal requests submitted via{" "}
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

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
              5. AI Output Disclaimer &amp; No Warranties
            </h2>
            <p>
              AI verdicts and summaries may be inaccurate, biased, satirical, or
              incomplete. The Judge is provided &ldquo;AS IS&rdquo; and
              &ldquo;AS AVAILABLE&rdquo; without warranties of any kind,
              express or implied, including fitness for a particular purpose,
              accuracy, or availability.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
              6. Limitation of Liability
            </h2>
            <p>
              To the maximum extent permitted by law, The Judge and its
              operators will not be liable for any indirect, incidental,
              special, consequential, or punitive damages, or any loss of data,
              reputation, or profits arising out of your use of the service or
              any user-submitted case or AI ruling.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
              7. Governing Law &amp; Contact
            </h2>
            <p>
              These Terms are governed by the laws of the State of New Mexico,
              United States, without regard to conflict-of-law principles. For
              takedown requests, deletion requests, or legal inquiries, contact
              the operator via{" "}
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
          <Link href="/privacy" className="hover:text-neutral-700 dark:hover:text-neutral-200">
            Privacy
          </Link>
          <Link href="/terms" className="text-neutral-700 dark:text-neutral-200">
            Terms
          </Link>
        </div>
        <span className="font-mono text-[11px]">judge.uriv.me</span>
      </footer>
    </div>
  );
}
