import type { Metadata } from "next";
import { DocumentPage } from "@/components/site/document-page";
import { ReportForm } from "@/features/reports/report-form";

export const metadata: Metadata = { title: "Report a page", robots: { index: false } };

export default function ReportPage() {
  return (
    <DocumentPage title="Report a page" lead="Tell us about a page that breaks the rules or hurts someone. You don’t need an account.">
      <ReportForm />
    </DocumentPage>
  );
}
