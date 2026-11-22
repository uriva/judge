import type { Metadata } from "next";
import CourtroomClient from "./CourtroomClient";

interface PageProps {
  params: Promise<{ id: string }>;
}

export function generateStaticParams() {
  return [{ id: "_" }];
}

export const metadata: Metadata = {
  title: "Courtroom Session — THE JUDGE",
  description:
    "View the live evidentiary record, findings of fact, and official AI judicial verdict.",
};

export default async function CasePage({ params }: PageProps) {
  const { id } = await params;
  return <CourtroomClient caseIdOrCode={id} />;
}
