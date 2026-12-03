/**
 * Shared form model for the three-step Launch Studio wizard.
 *
 * This pass is UI-only: the model captures every field shown in the design
 * reference, validates it client-side, and stops there. Nothing here talks to
 * the launch or upload APIs yet.
 */

export type LaunchStep = 0 | 1 | 2;

export type RevokeFlagKey = "update" | "freeze" | "mint" | "bundling";

export type RevokeFlags = Record<RevokeFlagKey, boolean>;

export type LaunchFormState = {
  // Step 1 — contract creation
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
  devBuySol: string;
  bundledBuySol: string;
  bundledWalletCount: string;
  bundledSlippage: string;
  bundledLaunchType: "safe";

  // Step 3 — auto-volume
  allocatedAmountSol: string;
  minBuySol: string;
  maxBuySol: string;
  volumeSlippage: string;
  delaySec: string;
};

export type FormErrors = Partial<Record<keyof LaunchFormState | `revoke.${RevokeFlagKey}`, string>>;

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
    title: "Create Your Solana Token",
    description: "Token identity, socials, supply decimals and which authorities to revoke.",
  },
  {
    label: "Bundled wallets",
    title: "Your Bundled Wallets",
    description: "Set the dev buy, bundled buy size and how many wallets to spread the supply across.",
  },
  {
    label: "Auto-Volume",
    title: "Volume Bot Settings",
    description: "Configure the automated buy range, budget and delay between volume transactions.",
  },
];

export const initialLaunchForm: LaunchFormState = {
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
  devBuySol: "0",
  bundledBuySol: "",
  bundledWalletCount: "",
  bundledSlippage: "0.15",
  bundledLaunchType: "safe",
  allocatedAmountSol: "",
  minBuySol: "",
  maxBuySol: "",
  volumeSlippage: "0.15",
  delaySec: "",
};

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

export function validateTokenStep(
  form: LaunchFormState
): FormErrors {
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

export function validateBundledStep(
  form: LaunchFormState
): FormErrors {
  const errors: FormErrors = {};

  const devBuy = requiredNumber(form.devBuySol, "Enter the dev buy amount.");
  if ("error" in devBuy) errors.devBuySol = devBuy.error;
  else if (devBuy.value < 0) errors.devBuySol = "Dev buy cannot be negative.";

  const bundledBuy = requiredNumber(form.bundledBuySol, "Enter the bundled buy amount.");
  if ("error" in bundledBuy) errors.bundledBuySol = bundledBuy.error;
  else if (bundledBuy.value < 0) errors.bundledBuySol = "Bundled buy cannot be negative.";

  const walletCount = requiredNumber(
    form.bundledWalletCount,
    "Enter how many bundled wallets to use."
  );
  if ("error" in walletCount) {
    errors.bundledWalletCount = walletCount.error;
  } else if (!Number.isInteger(walletCount.value) || walletCount.value < 0 || walletCount.value > 24) {
    errors.bundledWalletCount = "Use a whole number from 0 to 24.";
  }

  const slippage = requiredNumber(form.bundledSlippage, "Enter the slippage.");
  if ("error" in slippage) errors.bundledSlippage = slippage.error;
  else if (slippage.value < 0 || slippage.value > 1) {
    errors.bundledSlippage = "Slippage must be between 0 and 1.";
  }

  return errors;
}

export function validateVolumeStep(
  form: LaunchFormState
): FormErrors {
  const errors: FormErrors = {};

  const allocated = requiredNumber(
    form.allocatedAmountSol,
    "Enter the allocated volume amount."
  );
  if ("error" in allocated) errors.allocatedAmountSol = allocated.error;
  else if (allocated.value < 0) errors.allocatedAmountSol = "Amount cannot be negative.";

  const minBuy = requiredNumber(form.minBuySol, "Enter the minimum buy amount.");
  if ("error" in minBuy) errors.minBuySol = minBuy.error;
  else if (minBuy.value < 0) errors.minBuySol = "Minimum buy cannot be negative.";

  const maxBuy = requiredNumber(form.maxBuySol, "Enter the maximum buy amount.");
  if ("error" in maxBuy) errors.maxBuySol = maxBuy.error;
  else if (maxBuy.value < 0) errors.maxBuySol = "Maximum buy cannot be negative.";
  else if ("value" in minBuy && maxBuy.value < minBuy.value) {
    errors.maxBuySol = "Maximum buy must be greater than or equal to the minimum.";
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
  return validateVolumeStep(form);
}
