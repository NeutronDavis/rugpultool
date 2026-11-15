import type { DefaultSession } from "next-auth";

export type PlanTier = "FREE" | "TWO_MONTH" | "LIFETIME";
export type UserRole = "USER" | "ADMIN";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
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
    plan?: PlanTier;
    /** Epoch ms, or null for lifetime packages. */
    planExpiresAt?: number | null;
    role?: UserRole;
    disabled?: boolean;
  }
}
