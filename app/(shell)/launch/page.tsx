import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { Sparkles } from "lucide-react";

import { LaunchStudio } from "@/components/launch/LaunchStudio";
import { Paywall } from "@/components/billing/Paywall";
import { authOptions } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Launch Studio — rugpulltool",
  description:
    "Build a meme coin in three steps: contract creation, bundled wallets and an auto-volume bot.",
};

export default async function LaunchPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  if (!session.user.entitled) {
    return (
      <Paywall
        feature="Launch Studio"
        email={session.user.email ?? session.user.username}
      />
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-base-content">Launch Studio</h1>
        <a
          href="https://t.me/Rugpulltooldev"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-outline btn-sm shrink-0 gap-1.5"
        >
          <Sparkles className="h-4 w-4" />
          Get AI Help
        </a>
        {/* <p className="mt-1 text-xs sm:text-sm text-base-content/60 max-w-2xl">
          Three steps: shape the contract, split supply across bundled wallets, then configure the
          auto-volume bot. Review every value before anything goes on-chain.
        </p> */}
      </header>

      <LaunchStudio />
    </div>
  );
}
