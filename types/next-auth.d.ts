import type { DefaultSession } from "next-auth";

export type PlanTier = "FREE" | "ONE_MONTH" | "ONE_YEAR";
export type UserRole = "USER" | "ADMIN";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username?: string | null;
      plan: PlanTier;
      /** True when the account holds a live paid package. */
      entitled: boolean;
      role: UserRole;
      /** Convenience flag for the navbar and server guards. */
      isAdmin: boolean;
      /** Disabled accounts cannot sign in or use the paid surface. */
      disabled: boolean;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid?: string;
    username?: string | null;
    plan?: PlanTier;
    /** Epoch ms, or null when no paid term is active. */
    planExpiresAt?: number | null;
    role?: UserRole;
    disabled?: boolean;
  }
}
