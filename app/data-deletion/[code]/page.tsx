import type { Metadata } from "next";
import { Suspense } from "react";
import { DocumentPage } from "@/components/site/document-page";
import { allowByIp } from "@/lib/security/request";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Data deletion request", robots: { index: false } };

async function Request({ params }: Pick<PageProps<"/data-deletion/[code]">, "params">) {
  const { code } = await params;
  const known = /^[A-Za-z0-9]{16,64}$/.test(code) && (await allowByIp("deletionLookup"));
  const { data } = known
    ? await createAdminClient().from("data_deletion_requests").select("status, created_at").eq("confirmation_code", code).maybeSingle()
    : { data: null };
  if (!data) {
    return <DocumentPage title="No request with this code" lead="Check that the whole code is in the address. Orbit forgets requests after a year." />;
  }
  const on = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(data.created_at));
  return data.status === "completed" ? (
    <DocumentPage
      title="Your Instagram data is gone"
      lead={`Orbit deleted your Instagram connection, every Reel it had imported and the journeys made from them on ${on}. Nothing on Instagram changed.`}
    />
  ) : (
    <DocumentPage title="There was nothing to delete" lead={`On ${on} Orbit held no data for this Instagram login.`} />
  );
}

export default function DataDeletionStatusPage({ params }: PageProps<"/data-deletion/[code]">) {
  return (
    <Suspense>
      <Request params={params} />
    </Suspense>
  );
}
