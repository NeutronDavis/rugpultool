"use client";

import dynamic from "next/dynamic";

const WalletMultiButton = dynamic(
  async () => (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

/**
 * Wallet connect trigger. The wallet-adapter stylesheet is unlayered, so its
 * 48px height / 24px padding beat Tailwind utilities; the compact sizing lives
 * in `app/globals.css` under `.rpt-wallet-connect`.
 */
export function ConnectButton({ className = "" }: { className?: string }) {
  return (
    <div className="min-w-0 shrink-0">
      <WalletMultiButton
        className={`rpt-wallet-connect max-w-[160px] ${className}`}
      />
    </div>
  );
}

/** Mobile dropdown entry — full-width, used inside the mobile menu */
export function ConnectButtonMobile({ className = "" }: { className?: string }) {
  return (
    <WalletMultiButton
      className={`!w-full !justify-start !rounded-btn !bg-transparent !text-base-content hover:!bg-base-300 !text-sm !font-normal !min-h-0 !h-auto !px-3 !py-2 !shadow-none ${className}`}
    />
  );
}
