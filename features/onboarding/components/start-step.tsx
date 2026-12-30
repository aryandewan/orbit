import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/brand/logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { PlatformIcon } from "@/features/widgets/renderers/icons";

/** Two ways in. Neither one closes the other. */
export function StartStep({ onPage }: { onPage: () => void }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="px-5 py-2.5 nav:px-10 nav:py-3.5">
        <Link href="/" aria-label="Orbit, home" className="inline-flex min-h-11 items-center">
          <Wordmark />
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col justify-center gap-7 px-2.5 pb-8 nav:gap-10 nav:px-10 nav:pb-14">
        <h1 className="px-2.5 text-[42px] leading-[1.02] font-medium tracking-[-0.05em] nav:text-center nav:text-[64px]">Where should we start?</h1>
        <div className="grid grid-cols-1 gap-2.5 wide:grid-cols-2 wide:gap-4">
          <Option
            title="Bring in my Instagram"
            text="Orbit reads your Reels, spots the series and puts them in order. You keep posting where you already post."
            action={
              <Link href="/onboarding/instagram" className={buttonVariants()}>
                Connect Instagram
              </Link>
            }
          >
            <Strand names={["m4.webp", "m16.webp", "m10.webp", "m14.webp", "m9.webp", "m12.webp"]} />
            <Strand names={["t4.svg", "t5.svg", "t6.svg", "t7.svg", "t8.svg", "t9.svg"]} />
          </Option>
          <Option
            title="Just a page"
            text="Your links, photos and videos at one address. Connect Instagram later, or never."
            action={
              <Button variant="secondary" onClick={onPage}>
                Start with links
              </Button>
            }
          >
            <div className="grid grid-cols-2 gap-2 text-base">
              <span className="col-span-2 flex h-14 items-center rounded-2xl bg-primary px-4 font-medium text-primary-foreground">Order the tins</span>
              {([["instagram", "Instagram", "@kavya.makes"], ["youtube", "YouTube", "Kavya Makes"], ["x", "X", "@kavyamakes"], ["linkedin", "LinkedIn", "Kavya Menon"]] as const).map(
                ([platform, name, note]) => (
                  <span key={platform} className="flex h-14 items-center gap-2.5 rounded-2xl bg-[#f0f0ef] px-3.5 leading-[1.2] [&_svg]:size-[22px]">
                    <PlatformIcon platform={platform} />
                    <span>
                      <span className="block font-medium">{name}</span>
                      <span className="block text-sm text-muted-foreground">{note}</span>
                    </span>
                  </span>
                ),
              )}
            </div>
          </Option>
        </div>
      </main>
    </div>
  );
}

function Option({ title, text, action, children }: { title: string; text: string; action: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-6 rounded-panel bg-card px-5 py-7 nav:px-10 nav:py-9">
      <div>
        <h2 className="text-[28px] leading-[1.1] font-medium tracking-[-0.04em] nav:text-[34px]">{title}</h2>
        <p className="mt-2.5 max-w-[30em] text-muted-foreground">{text}</p>
      </div>
      <div aria-hidden className="grid flex-1 content-center gap-2.5">
        {children}
      </div>
      <div>{action}</div>
    </section>
  );
}

function Strand({ names }: { names: string[] }) {
  return (
    <div className="grid grid-cols-6 gap-1.5 nav:gap-2">
      {names.map((name) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={name} src={`/samples/${name}`} alt="" className="aspect-[3/4] w-full rounded-lg object-cover nav:rounded-xl" />
      ))}
    </div>
  );
}
