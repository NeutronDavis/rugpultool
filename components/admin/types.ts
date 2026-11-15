export type AdminPlan = "FREE" | "TWO_MONTH" | "LIFETIME";
export type AdminRole = "USER" | "ADMIN";

export type AdminUserRow = {
  id: string;
  email: string;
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
  hasPassword: boolean;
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

export type AdminUserDetail = {
  user: AdminUserDetailUser;
  payments: AdminPaymentRow[];
};

export type AdminAuditRow = {
  id: string;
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
