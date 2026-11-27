import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { ScrollProgressBar } from "@/components/landing/ScrollProgressBar";
import {
  FeatureGrid,
  HowItWorks,
  Pricing,
  ClosingCta,
} from "@/components/landing/Sections";
import { RecentlyRuggedTokens } from "@/components/landing/RecentlyRuggedTokens";

export const metadata = {
  title: "rugpulltool — launch and control memecoins",
  description:
    "Launch Solana memecoins on a bonding curve in one signed transaction. Creator-owned liquidity, creator-held authorities, and your dev buy disclosed before you sign.",
};

export default function LandingPage() {
  return (
    <>
      <ScrollProgressBar />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-hairline-grid [mask-image:radial-gradient(ellipse_at_top,black,transparent_72%)]" />
        <div className="pointer-events-none absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-primary/10 blur-[120px]" />

        <div className="relative mx-auto max-w-7xl px-3 py-10 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="max-w-3xl">
            <span className="badge badge-ghost badge-sm text-base-content/40">v1.0</span>

            <h1 className="mt-5 text-3xl font-semibold leading-[1.1] tracking-[-0.035em] text-balance-tight sm:text-5xl lg:text-6xl">
              Automated memecoin launch
              <br className="hidden sm:block" />{" "}
              <span className="text-primary">and control tool</span>.
            </h1>

            <p className="mt-4 sm:mt-5 max-w-xl text-sm sm:text-[15px] leading-relaxed text-base-content/55">
              Rugpull tool for Solana, BNB and Robinhood chain. Everything you need to launch your
              memecoin and take your profits and secure your crypto without hassle all in one
              platform.
            </p>

            <div className="mt-7 sm:mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/login" className="btn btn-primary w-full sm:w-auto">
                Get access
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="#pricing" className="btn btn-ghost w-full sm:w-auto">
                View plans
              </Link>
            </div>

            <p className="mt-4 text-[11px] text-base-content/35">
              Radar free forever · No launch fee · No cut of creator revenue
            </p>
          </div>
        </div>
      </section>

      <RecentlyRuggedTokens />
      <FeatureGrid />
      <HowItWorks />
      <Pricing />
      <ClosingCta />
    </>
  );
}
