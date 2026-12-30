import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Wordmark } from "@/components/brand/logo";
import { siteLinks } from "@/components/site/footer";
import { buttonVariants } from "@/components/ui/button";
import { ClaimProvider, EndingClaim } from "@/features/landing/components/claim";
import { Hero } from "@/features/landing/components/hero";
import { Looks } from "@/features/landing/components/looks";
import { People } from "@/features/landing/components/people";
import { Person } from "@/features/landing/components/pic";
import { Questions } from "@/features/landing/components/questions";
import { Say } from "@/features/landing/components/say";
import { Series } from "@/features/landing/components/series";
import { KeepsMeasuring, Settles } from "@/features/landing/scroll";
import { lookFonts } from "@/features/profiles/looks/fonts";
import "@/features/landing/landing.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** The six people stand up from the middle outwards. */
const crowd = [2, 1, 0, 5, 3, 4] as const;

export default function LandingPage() {
  return (
    <KeepsMeasuring className={`landing ${lookFonts}`}>
      <ClaimProvider>
        <header className="flex items-center justify-between px-5 py-2.5 nav:px-10 nav:py-[18px]">
          <Link href="/" aria-label="Orbit, home" className="inline-flex min-h-11 items-center">
            <Wordmark height={33} className="max-nav:h-[26px] max-nav:w-auto" />
          </Link>
          <div className="flex items-center gap-3 text-[15px] whitespace-nowrap nav:gap-[22px] nav:text-base">
            <Link href="/login" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
              Sign in
            </Link>
            <Link href="/signup" className={buttonVariants({ size: "sm", className: "max-nav:px-3 max-nav:text-[15px]" })}>
              Create your page
            </Link>
          </div>
        </header>
        <main>
          <Hero />
          <Say />
          <People />
          <Looks />
          <Series />
          <Questions />
          <section className="px-3 pt-28 text-center nav:px-10 nav:pt-[clamp(120px,14vw,210px)]">
            <EndingClaim />
            <Settles from={100} to={62} className="crowd" aria-hidden>
              {crowd.map((n, index) => (
                <span key={n} style={{ "--i": Math.round(Math.abs(index - 2.5) - 0.5) } as CSSProperties}>
                  <Person n={n} />
                </span>
              ))}
            </Settles>
          </section>
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1.5 bg-foreground px-5 pt-[18px] pb-[22px] text-base text-[#b4b4b4] nav:px-10 nav:py-[26px]">
          <Wordmark className="text-white" />
          <nav aria-label="About Orbit" className="flex flex-wrap gap-x-[22px] nav:gap-x-7">
            {siteLinks.map((link) => (
              <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center hover:text-white">
                {link.label}
              </Link>
            ))}
          </nav>
        </footer>
      </ClaimProvider>
    </KeepsMeasuring>
  );
}
