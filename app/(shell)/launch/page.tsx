import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { LaunchStudio } from "@/components/launch/LaunchStudio";
import { Paywall } from "@/components/billing/Paywall";
import { authOptions } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Launch Studio — rugpulltool",
  description:
    "Build a Solana meme coin in three steps: contract creation, bundled wallets and an auto-volume bot.",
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
      <header>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-base-content">Launch Studio</h1>
        {/* <p className="mt-1 text-xs sm:text-sm text-base-content/60 max-w-2xl">
          Three steps: shape the contract, split supply across bundled wallets, then configure the
          auto-volume bot. Review every value before anything goes on-chain.
        </p> */}
      </header>

      <LaunchStudio />
    </div>
  );
}
