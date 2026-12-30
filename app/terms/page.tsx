import type { Metadata } from "next";
import Link from "next/link";
import { Contact } from "@/components/site/contact";
import { DocumentPage } from "@/components/site/document-page";

export const metadata: Metadata = { title: "Terms", description: "The rules for having a page on Orbit." };

export default function TermsPage() {
  return (
    <DocumentPage title="Terms" lead="The rules for having a page on Orbit. Last changed on 30 December 2026.">
      <h2>Your page is yours</h2>
      <p>
        What you put on Orbit stays yours. You let Orbit store it and show it to the people you choose to show it to, and that ends when you take it down. Only put up things
        you’re allowed to use.
      </p>
      <h2>Your address</h2>
      <p>
        One account has one address. If you change it or delete your account, someone else can take the old one. Addresses that pretend to be another person or company can be
        taken back.
      </p>
      <h2>Instagram</h2>
      <p>
        Connecting Instagram is your choice, and only connect an account that’s yours to manage. Orbit depends on Meta’s service there. If Meta changes or stops it, new Reels
        may stop arriving. Orbit isn’t made, checked or paid for by Meta or Instagram.
      </p>
      <h2>What isn’t allowed</h2>
      <ul>
        <li>Pretending to be someone you’re not.</li>
        <li>Harassing, threatening or sharing private things about people.</li>
        <li>Scams, harmful software and links that lead to them.</li>
        <li>Sexual content involving anyone under 18, and anything else that’s against the law.</li>
        <li>Trying to break Orbit, get into other accounts, or collect other people’s pages in bulk.</li>
      </ul>
      <p>
        Pages that do these things can be taken down and their accounts closed. Seen one? <Link href="/report">Report it</Link>.
      </p>
      <h2>How Orbit works for you</h2>
      <p>
        Orbit sorts your Reels by reading their captions, and it can get one wrong. You can correct everything it does. Orbit is offered as it is: it may be unavailable at
        times, and it isn’t a backup of your work.
      </p>
      <h2>Leaving</h2>
      <p>
        You can delete your account whenever you like in <Link href="/dashboard/settings">Settings</Link>. If these rules change in a way that matters to you, you’ll hear
        about it before it counts.
      </p>
      <p>
        <Link href="/privacy">Privacy</Link> explains what happens to your data.
      </p>
      <Contact>Questions? Write to</Contact>
    </DocumentPage>
  );
}
