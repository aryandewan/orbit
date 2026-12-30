import type { Metadata } from "next";
import Link from "next/link";
import { Contact } from "@/components/site/contact";
import { DocumentPage } from "@/components/site/document-page";

export const metadata: Metadata = { title: "Accessibility", description: "How Orbit is made to work for everyone, and what still doesn’t." };

export default function AccessibilityPage() {
  return (
    <DocumentPage title="Accessibility" lead="Orbit is meant to work for everyone. The goal is level AA of the Web Content Accessibility Guidelines, version 2.2.">
      <h2>What you can count on</h2>
      <ul>
        <li>Everything works with a keyboard. Where you can drag something, buttons do the same job.</li>
        <li>Text can grow to twice its size without anything being lost.</li>
        <li>Problems are told in words, never by colour alone.</li>
        <li>If your device asks for less motion, nothing slides or flies.</li>
        <li>The numbers in every chart are also there as a table.</li>
      </ul>
      <h2>What isn’t good enough yet</h2>
      <ul>
        <li>Creators write the descriptions of their own pictures, and some leave them out.</li>
        <li>Reels play inside Instagram’s own player, and captions there depend on the creator.</li>
        <li>No outside expert has checked Orbit yet.</li>
      </ul>
      <Contact>Something in your way? Write to</Contact>
      <p>
        To tell us about somebody’s page, <Link href="/report">report it</Link>.
      </p>
    </DocumentPage>
  );
}
