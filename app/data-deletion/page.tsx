import type { Metadata } from "next";
import Link from "next/link";
import { DocumentPage } from "@/components/site/document-page";

export const metadata: Metadata = {
  title: "Delete your data",
  description: "How to delete your Orbit account, or only the data Orbit took from Instagram.",
};

export default function DataDeletionPage() {
  return (
    <DocumentPage title="Delete your data" lead="You can delete everything, or only what came from Instagram.">
      <h2>Only the Instagram data</h2>
      <p>
        Open <Link href="/dashboard/settings/integrations">Instagram settings</Link> and choose Disconnect. Pick the choice that deletes, and Orbit removes the
        connection, the imported Reels and the journeys made from them right away.
      </p>
      <p>
        You can also remove Orbit in your Facebook settings under Business integrations and ask for your data to be deleted there. Facebook gives you a code and a link
        that shows when it was done.
      </p>
      <h2>Your whole account</h2>
      <p>
        Open <Link href="/dashboard/settings">Settings</Link> and choose Delete my account. Your page, pictures, journeys, visit counts
        and sign-in go with it, and your address becomes free for someone else.
      </p>
      <p>Neither of these changes anything on Instagram.</p>
    </DocumentPage>
  );
}
