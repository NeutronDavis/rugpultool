import { NextResponse } from "next/server";
import type { Plan, Role } from "@prisma/client";

import { AdminError } from "@/lib/admin";

export function adminErrorResponse(err: unknown) {
  if (err instanceof AdminError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }

  console.error("[admin] request failed:", err);
  return NextResponse.json({ error: "Admin request failed." }, { status: 500 });
}

type AdminUserLike = {
  id: string;
  username?: string | null;
  email: string | null;
  name?: string | null;
  plan: Plan;
  planExpiresAt: Date | null;
  role: Role;
  disabled: boolean;
  disabledAt?: Date | null;
  disabledReason?: string | null;
  licenseKeyHash?: string | null;
};

export function serializeAdminUser(user: AdminUserLike) {
  return {
    id: user.id,
    username: user.username ?? null,
    email: user.email ?? null,
    name: user.name ?? null,
    plan: user.plan,
    planExpiresAt: user.planExpiresAt?.toISOString() ?? null,
    role: user.role,
    disabled: user.disabled,
    disabledAt: user.disabledAt?.toISOString() ?? null,
    disabledReason: user.disabledReason ?? null,
    hasLicenseKey: Boolean(user.licenseKeyHash),
  };
}
