import { NextResponse } from "next/server";

import {
  deleteUser,
  getUserDetail,
  requireAdmin,
} from "@/lib/admin";
import { adminErrorResponse } from "@/lib/admin-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/users/[id] — user detail plus recent payments. */
export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    await requireAdmin();
    const { user, wallet, payments } = await getUserDetail(params.id);

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name,
        image: user.image,
        plan: user.plan,
        planExpiresAt: user.planExpiresAt?.toISOString() ?? null,
        role: user.role,
        disabled: user.disabled,
        disabledAt: user.disabledAt?.toISOString() ?? null,
        disabledReason: user.disabledReason,
        createdAt: user.createdAt.toISOString(),
        hasPassword: Boolean(user.passwordHash),
        hasLicenseKey: Boolean(user.licenseKeyHash),
      },
      wallet: {
        id: wallet.id,
        balanceCents: wallet.balanceCents,
        balanceUsd: wallet.balanceCents / 100,
        currency: wallet.currency,
      },
      payments: payments.map((payment) => ({
        id: payment.id,
        plan: payment.plan,
        status: payment.status,
        amountLamports: payment.amountLamports.toString(),
        amountSol: Number(payment.amountLamports) / 1_000_000_000,
        reference: payment.reference,
        signature: payment.signature,
        expiresAt: payment.expiresAt.toISOString(),
        confirmedAt: payment.confirmedAt?.toISOString() ?? null,
        createdAt: payment.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return adminErrorResponse(err);
  }
}

/** DELETE /api/admin/users/[id] — permanent delete, confirmed by username. */
export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const admin = await requireAdmin();

    let body: { confirmUsername?: string };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const result = await deleteUser({
      admin,
      userId: params.id,
      confirmUsername: body.confirmUsername ?? "",
    });

    return NextResponse.json(result);
  } catch (err) {
    return adminErrorResponse(err);
  }
}
