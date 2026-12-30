import type { Metadata } from "next";
import Link from "next/link";
import { Contact } from "@/components/site/contact";
import { DocumentPage } from "@/components/site/document-page";

export const metadata: Metadata = { title: "Privacy", description: "What Orbit keeps, why, and how to have it deleted." };

// Every line here describes something the code does. Change them together.
export default function PrivacyPage() {
  return (
    <DocumentPage title="Privacy" lead="What Orbit keeps, why it needs it, and how you get rid of it. Last changed on 31 December 2026.">
      <h2>When you have a page</h2>
      <ul>
        <li>Your email, and a scrambled form of your password that can’t be turned back.</li>
        <li>If you sign in with Google: your email, name and the link to your photo, as Google sends them. Your name is filled in on your draft page, where you can change it. Orbit can’t see anything else in your Google account.</li>
        <li>Your address, and what you put on your page: name, photo, words, links and pictures.</li>
        <li>Your settings.</li>
        <li>
          If you signed up through a link on someone’s page: whose page or journey it was. It’s kept with your account, not in your browser, so Orbit can learn how people find
          it. That creator is never told.
        </li>
      </ul>
      <p>Drafts are only yours. What you put live is open to anyone with the address, and to search engines unless you turn that off.</p>

      <h2>When you connect Instagram</h2>
      <p>
        You sign in with Meta, and Orbit never sees your Instagram password. Orbit then reads your account name and your Reels: their captions, covers, links and dates. It
        uses them to find your series, put the episodes in order and show them on your page.
      </p>
      <ul>
        <li>Orbit never reads your messages, and never posts, changes or deletes anything on Instagram.</li>
        <li>Orbit doesn’t copy your videos or covers. It keeps the link to them, and Instagram shows them.</li>
        <li>Posts that aren’t Reels are skipped and not kept.</li>
        <li>The key Meta gives Orbit is encrypted, stays on our servers and is forgotten as soon as you disconnect.</li>
        <li>Only the journeys you choose to show are public. Everything else Orbit reads is only yours.</li>
      </ul>

      <h2>When you visit someone’s page</h2>
      <p>
        Orbit counts visits so creators can see which journeys people open. It notes what was opened, when, and the name of the site you came from. It sets no tracking
        cookie and doesn’t keep your network address: the address is only used, scrambled together with the time and a secret, to avoid counting the same visit twice.
        Creators see totals, never people.
      </p>
      <p>
        Pages end with an invitation from Orbit to make your own. Orbit counts how often it’s seen and tapped, in the same way and without knowing who you are. The link to
        sign up carries the name of the page you were on, and nothing about you.
      </p>
      <p>
        Covers load from Instagram and video covers from YouTube, so those companies can see that your browser asked for them. A video only starts, and only then brings its
        own rules and cookies, when you press play.
      </p>

      <h2>Cookies</h2>
      <p>Orbit sets the cookies that keep you signed in, and short-lived ones while you connect Instagram or reset a password. There are no advertising cookies.</p>

      <h2>Who else handles it</h2>
      <p>
        Companies that run the servers, the database and the email Orbit sends handle data for Orbit and only for that. Orbit doesn’t sell data and doesn’t share it for
        advertising.
      </p>

      <h2>How long it stays</h2>
      <ul>
        <li>Your account and page: until you delete them.</li>
        <li>What came from Instagram: until you disconnect and choose to delete it, or delete your account. A Reel you delete on Instagram leaves your page at Orbit’s next full check and is deleted about a week later.</li>
        <li>Visit counts, and how often the invitation was seen or tapped: 400 days.</li>
        <li>Where you came from when you signed up: until you delete your account.</li>
        <li>The log of checks on your Instagram: 30 days.</li>
        <li>Backups can hold deleted data a little longer, until they’re replaced.</li>
      </ul>

      <h2>What you can do</h2>
      <p>
        In <Link href="/dashboard/settings">Settings</Link> you can download everything Orbit keeps about you, change it, or delete your account.{" "}
        <Link href="/data-deletion">How to delete your data</Link> has every way, including from Meta’s side.
      </p>
      <Contact>Questions, or something you can’t do there? Write to</Contact>
    </DocumentPage>
  );
}
