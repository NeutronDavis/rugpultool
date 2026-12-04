export type AdminPlan = "FREE" | "ONE_MONTH" | "ONE_YEAR";
export type AdminRole = "USER" | "ADMIN";

export type AdminUserRow = {
  id: string;
  username: string | null;
  email: string | null;
  name: string | null;
  plan: AdminPlan;
  planExpiresAt: string | null;
  planExpiresAtLabel: string | null;
  role: AdminRole;
  disabled: boolean;
  disabledAt: string | null;
  disabledReason: string | null;
  createdAt: string;
  createdAtLabel: string;
  hasLicenseKey: boolean;
  entitled: boolean;
};

export type AdminUserDetailUser = Omit<
  AdminUserRow,
  "entitled" | "planExpiresAtLabel" | "createdAtLabel"
> & {
  image: string | null;
};

export type AdminPaymentRow = {
  id: string;
  plan: AdminPlan;
  status: "PENDING" | "CONFIRMED" | "EXPIRED";
  amountLamports: string;
  amountSol: number;
  reference: string;
  signature: string | null;
  expiresAt: string;
  confirmedAt: string | null;
  createdAt: string;
};

export type AdminWallet = {
  id: string;
  balanceCents: number;
  balanceUsd: number;
  currency: string;
};

export type AdminUserDetail = {
  user: AdminUserDetailUser;
  wallet: AdminWallet;
  payments: AdminPaymentRow[];
};

export type AdminAuditRow = {  id: string;
  adminEmail: string;
  targetEmail: string;
  action: string;
  fromPlan: AdminPlan | null;
  toPlan: AdminPlan | null;
  fromExpiresAt: string | null;
  toExpiresAt: string | null;
  note: string | null;
  createdAt: string;
  createdAtLabel: string;
};

export type AdminReferralRow = {
  id: string;
  referrer: string | null;
  discoverySource: string | null;
  contactHint: string | null;
  createdAt: string;
  createdAtLabel: string;
};

export type AdminReviewRow = {
  id: string;
  authorName: string;
  handle: string | null;
  plan: AdminPlan | null;
  rating: number;
  title: string | null;
  body: string;
  featured: boolean;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};
