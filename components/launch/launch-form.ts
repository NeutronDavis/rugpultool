/**
 * Shared form model for the three-step Launch Studio wizard.
 *
 * This pass is UI-only: the model captures every field shown in the design
 * reference, validates it client-side, and stops there. Nothing here talks to
 * the launch or upload APIs yet.
 *
 * Amount fields are deliberately chain-neutral (for example `devBuyAmount`
 * rather than a currency-specific name) so the same form can target any
 * supported network. No currency suffix is shown in the UI.
 */

import { formatUsdCents, parseUsdToCents } from "@/lib/money";

export type LaunchStep = 0 | 1 | 2 | 3;

export type RevokeFlagKey = "update" | "freeze" | "mint" | "bundling";

export type RevokeFlags = Record<RevokeFlagKey, boolean>;

export type AllocationMode = "percent" | "amount";

export type LaunchNetwork = "solana" | "bnb" | "robinhood";

export const LAUNCH_NETWORKS: {
  value: LaunchNetwork;
  label: string;
  amountUnit: string;
}[] = [
  { value: "solana", label: "Solana (SOL)", amountUnit: "SOL" },
  { value: "bnb", label: "BNB Chain (BNB)", amountUnit: "BNB" },
  { value: "robinhood", label: "Robinhood Chain", amountUnit: "Robinhood Chain" },
];

export function getNetworkAmountUnit(network: LaunchNetwork): string {
  return LAUNCH_NETWORKS.find((entry) => entry.value === network)?.amountUnit ?? "SOL";
}

export type LaunchFormState = {
  // Step 1 — contract creation
  launchNetwork: LaunchNetwork;
  name: string;
  ticker: string;
  decimals: string;
  description: string;
  website: string;
  twitter: string;
  telegram: string;
  fakeMarketcap: string;
  imageFile: File | null;
  revoke: RevokeFlags;

  // Step 2 — bundled wallets
  devBuyAmount: string;
  bundledWalletCount: string;
  bundledAllocationMode: AllocationMode;
  bundledAllocations: string[];
  bundledSlippage: string;
  bundledLaunchType: "safe";

  // Step 3 — auto-volume
  allocatedAmount: string;
  minBuyAmount: string;
  maxBuyAmount: string;
  volumeSlippage: string;
  delaySec: string;

  // Step 4 — liquidity provision (paid from the user wallet)
  liquidityAmount: string;
};

export type FormErrorKey =
  | keyof LaunchFormState
  | `revoke.${RevokeFlagKey}`
  | `bundledAllocations.${number}`;

export type FormErrors = Partial<Record<FormErrorKey, string>>;

export type UpdateField = <K extends keyof LaunchFormState>(
  key: K,
  value: LaunchFormState[K]
) => void;

export type UpdateRevoke = (key: RevokeFlagKey, value: boolean) => void;

export const STEP_META: {
  label: string;
  title: string;
  description: string;
}[] = [
  {
    label: "Contract creation",
    title: "Create Your Token",
    description: "Token identity, socials, supply decimals and which authorities to revoke.",
  },
  {
    label: "Bundled wallets",
    title: "Your Bundled Wallets",
    description:
      "Set the dev buy and spread the supply across as many bundled wallets as you need.",
  },
  {
    label: "Auto-Volume",
    title: "Volume Bot Settings",
    description: "Configure the automated buy range, budget and delay between volume transactions.",
  },
  {
    label: "Liquidity",
    title: "Liquidity Provision",
    description:
      "Pay the liquidity amount from your wallet balance before creating the coin.",
  },
];

export const initialLaunchForm: LaunchFormState = {
  launchNetwork: "solana",
  name: "",
  ticker: "",
  decimals: "9",
  description: "",
  website: "",
  twitter: "",
  telegram: "",
  fakeMarketcap: "",
  imageFile: null,
  revoke: {
    update: false,
    freeze: false,
    mint: false,
    bundling: false,
  },
  devBuyAmount: "0",
  bundledWalletCount: "",
  bundledAllocationMode: "percent",
  bundledAllocations: [],
  bundledSlippage: "0.15",
  bundledLaunchType: "safe",
  allocatedAmount: "",
  minBuyAmount: "",
  maxBuyAmount: "",
  volumeSlippage: "0.15",
  delaySec: "",
  liquidityAmount: "",
};

/* ------------------------------------------------------------------ */
/* Allocation helpers                                                  */
/* ------------------------------------------------------------------ */

/** Resize the allocation array, preserving existing values by index. */
export function resizeAllocations(allocations: string[], count: number): string[] {
  if (!Number.isSafeInteger(count) || count < 0) return allocations;
  if (count === allocations.length) return allocations;
  if (count < allocations.length) return allocations.slice(0, count);
  return [
    ...allocations,
    ...Array.from({ length: count - allocations.length }, () => ""),
  ];
}

/** Sum the numeric entries, ignoring blanks and invalid values. */
export function sumAllocations(allocations: string[]): number {
  return allocations.reduce((total, value) => {
    if (value.trim() === "") return total;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? total + parsed : total;
  }, 0);
}

export function formatAllocationTotal(value: number): string {
  return (Math.round(value * 100) / 100).toString();
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

function requiredNumber(
  value: string,
  message = "Enter a value."
): { value: number } | { error: string } {
  if (value.trim() === "") return { error: message };
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return { error: "Enter a valid number." };
  return { value: parsed };
}

export function validateTokenStep(form: LaunchFormState): FormErrors {
  const errors: FormErrors = {};

  if (!form.name.trim()) {
    errors.name = "Enter a coin name.";
  } else if (form.name.trim().length > 32) {
    errors.name = "Name must be 32 characters or fewer.";
  }

  if (!form.ticker.trim()) {
    errors.ticker = "Enter a ticker symbol.";
  } else if (!/^[A-Za-z0-9]{1,10}$/.test(form.ticker.trim())) {
    errors.ticker = "Ticker must be 1–10 letters or digits.";
  }

  const decimals = Number(form.decimals);
  if (
    form.decimals.trim() === "" ||
    !Number.isInteger(decimals) ||
    decimals < 0 ||
    decimals > 9
  ) {
    errors.decimals = "Use a whole number from 0 to 9.";
  }

  if (form.fakeMarketcap.trim() !== "") {
    const marketcap = Number(form.fakeMarketcap);
    if (!Number.isFinite(marketcap) || marketcap < 0 || marketcap > 100_000) {
      errors.fakeMarketcap = "Use a value from 0 to 100,000.";
    }
  }

  if (!form.imageFile) {
    errors.imageFile = "Choose a token image.";
  }

  return errors;
}

export function validateBundledStep(form: LaunchFormState): FormErrors {
  const errors: FormErrors = {};

  const devBuy = requiredNumber(form.devBuyAmount, "Enter the dev buy amount.");
  if ("error" in devBuy) errors.devBuyAmount = devBuy.error;
  else if (devBuy.value < 0) errors.devBuyAmount = "Dev buy cannot be negative.";

  const walletCount = requiredNumber(
    form.bundledWalletCount,
    "Enter how many bundled wallets to use."
  );
  const count =
    "error" in walletCount
      ? null
      : Number.isSafeInteger(walletCount.value) && walletCount.value >= 0
        ? walletCount.value
        : null;

  if ("error" in walletCount) {
    errors.bundledWalletCount = walletCount.error;
  } else if (count === null) {
    errors.bundledWalletCount = "Use a whole number of wallets.";
  }

  const slippage = requiredNumber(form.bundledSlippage, "Enter the slippage.");
  if ("error" in slippage) errors.bundledSlippage = slippage.error;
  else if (slippage.value < 0 || slippage.value > 1) {
    errors.bundledSlippage = "Slippage must be between 0 and 1.";
  }

  if (count !== null && count > 0) {
    if (form.bundledAllocations.length < count) {
      errors.bundledAllocations = "Enter an allocation for every bundled wallet.";
    }

    for (let index = 0; index < count; index += 1) {
      const value = form.bundledAllocations[index] ?? "";
      if (value.trim() === "") {
        errors[`bundledAllocations.${index}`] = "Enter an amount.";
        continue;
      }

      const parsed = Number(value);
      if (!Number.isFinite(parsed)) {
        errors[`bundledAllocations.${index}`] = "Enter a valid number.";
        continue;
      }

      if (form.bundledAllocationMode === "percent") {
        if (parsed < 0 || parsed > 100) {
          errors[`bundledAllocations.${index}`] = "Use a value from 0 to 100.";
        }
      } else if (parsed < 0) {
        errors[`bundledAllocations.${index}`] = "Amount cannot be negative.";
      }
    }

    if (form.bundledAllocationMode === "percent") {
      const total = sumAllocations(form.bundledAllocations.slice(0, count));
      if (Math.abs(total - 100) > 0.01) {
        errors.bundledAllocations =
          `Allocations must total 100% (currently ${formatAllocationTotal(total)}%).`;
      }
    }
  }

  return errors;
}

export function validateVolumeStep(form: LaunchFormState): FormErrors {
  const errors: FormErrors = {};

  const allocated = requiredNumber(
    form.allocatedAmount,
    "Enter the allocated volume amount."
  );
  if ("error" in allocated) errors.allocatedAmount = allocated.error;
  else if (allocated.value < 0) errors.allocatedAmount = "Amount cannot be negative.";

  const minBuy = requiredNumber(form.minBuyAmount, "Enter the minimum buy amount.");
  if ("error" in minBuy) errors.minBuyAmount = minBuy.error;
  else if (minBuy.value < 0) errors.minBuyAmount = "Minimum buy cannot be negative.";

  const maxBuy = requiredNumber(form.maxBuyAmount, "Enter the maximum buy amount.");
  if ("error" in maxBuy) errors.maxBuyAmount = maxBuy.error;
  else if (maxBuy.value < 0) errors.maxBuyAmount = "Maximum buy cannot be negative.";
  else if ("value" in minBuy && maxBuy.value < minBuy.value) {
    errors.maxBuyAmount = "Maximum buy must be greater than or equal to the minimum.";
  }

  const slippage = requiredNumber(form.volumeSlippage, "Enter the slippage.");
  if ("error" in slippage) errors.volumeSlippage = slippage.error;
  else if (slippage.value < 0 || slippage.value > 1) {
    errors.volumeSlippage = "Slippage must be between 0 and 1.";
  }

  const delay = requiredNumber(form.delaySec, "Enter the delay in seconds.");
  if ("error" in delay) errors.delaySec = delay.error;
  else if (!Number.isInteger(delay.value) || delay.value < 0) {
    errors.delaySec = "Use a whole number of seconds.";
  }

  return errors;
}

export function validateStep(step: LaunchStep, form: LaunchFormState): FormErrors {
  if (step === 0) return validateTokenStep(form);
  if (step === 1) return validateBundledStep(form);
  if (step === 2) return validateVolumeStep(form);
  return {};
}

/**
 * Step 4 needs the wallet balance, so it is validated separately from
 * `validateStep`. `balanceCents` must be a non-null fetched balance.
 */
export function validateLiquidityStep(
  form: LaunchFormState,
  balanceCents: number
): FormErrors {
  const errors: FormErrors = {};
  const amountCents = parseUsdToCents(form.liquidityAmount);

  if (amountCents === null) {
    errors.liquidityAmount = "Enter a valid USD amount greater than zero.";
  } else if (amountCents > balanceCents) {
    errors.liquidityAmount = `Insufficient balance. You need ${formatUsdCents(
      amountCents - balanceCents
    )} more.`;
  }

  return errors;
}
