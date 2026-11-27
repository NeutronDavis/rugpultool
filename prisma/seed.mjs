/**
 * Seed script for the rugpulltool database.
 *
 * Covers every table in schema.prisma:
 *   - users                (FREE / ONE_MONTH / ONE_YEAR)
 *   - accounts             (one linked legacy account)
 *   - sessions             (one active NextAuth session)
 *   - verification_tokens  (one example verification token)
 *   - payments             (one historical confirmed Solana Pay payment)
 *   - reviews              (sample testimonials for the public reviews page)
 *   - referral_requests    (sample access requests from the sign-up tab)
 *
 * Idempotent: safe to run repeatedly (`npm run db:seed`).
 *
 * Demo credentials (username / license key):
 *   demo      / DEMO-LICENSE-KEY-2026       (ONE_YEAR)
 *   free      / FREE-LICENSE-KEY-2026       (FREE)
 *   onemonth  / MONTH-LICENSE-KEY-2026      (ONE_MONTH)
 *   oneyear   / YEAR-LICENSE-KEY-2026       (ONE_YEAR)
 *   admin     / ADMIN-LICENSE-KEY-2026      (ONE_YEAR, ADMIN role)
 */

import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { randomUUID } from "node:crypto";

const prisma = new PrismaClient();

const DAY = 24 * 60 * 60 * 1000;

async function main() {
  const now = Date.now();

  const users = [
    {
      username: "demo",
      email: "demo@rugpulltool",
      name: "Demo User",
      licenseKey: "DEMO-LICENSE-KEY-2026",
      plan: "ONE_YEAR",
      planExpiresAt: new Date(now + 365 * DAY),
    },
    {
      username: "free",
      email: "free@rugpulltool",
      name: "Free Tier",
      licenseKey: "FREE-LICENSE-KEY-2026",
      plan: "FREE",
      planExpiresAt: null,
    },
    {
      username: "onemonth",
      email: "onemonth@rugpulltool",
      name: "One-Month Holder",
      licenseKey: "MONTH-LICENSE-KEY-2026",
      plan: "ONE_MONTH",
      planExpiresAt: new Date(now + 30 * DAY),
    },
    {
      username: "oneyear",
      email: "oneyear@rugpulltool",
      name: "One-Year Holder",
      licenseKey: "YEAR-LICENSE-KEY-2026",
      plan: "ONE_YEAR",
      planExpiresAt: new Date(now + 365 * DAY),
    },
    {
      // Legacy email-only account retained for admin compatibility.
      username: "legacy",
      email: "google.user@rugpulltool",
      name: "Legacy User",
      image: "https://lh3.googleusercontent.com/a/default-user=s96-c",
      licenseKey: "LEGACY-LICENSE-KEY-2026",
      plan: "FREE",
      planExpiresAt: null,
    },
    {
      username: "admin",
      email: "admin@rugpulltool",
      name: "Admin",
      licenseKey: "ADMIN-LICENSE-KEY-2026",
      plan: "ONE_YEAR",
      planExpiresAt: new Date(now + 365 * DAY),
      role: "ADMIN",
    },
  ];

  for (const user of users) {
    const licenseKeyHash = await hash(user.licenseKey, 12);

    // Match by username or email so seeding an existing database (created
    // before the username migration) updates rows instead of duplicating them.
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ username: user.username }, { email: user.email }],
      },
      select: { id: true },
    });

    const data = {
      username: user.username,
      email: user.email,
      name: user.name,
      image: user.image ?? null,
      licenseKeyHash,
      plan: user.plan,
      planExpiresAt: user.planExpiresAt,
      role: user.role ?? "USER",
      disabled: false,
      disabledAt: null,
      disabledReason: null,
    };

    if (existing) {
      await prisma.user.update({ where: { id: existing.id }, data });
    } else {
      await prisma.user.create({ data });
    }
  }

  const legacyUser = await prisma.user.findUniqueOrThrow({
    where: { username: "legacy" },
  });
  const demoUser = await prisma.user.findUniqueOrThrow({
    where: { username: "demo" },
  });

  // One linked legacy OAuth account (kept to show how old rows look).
  await prisma.account.upsert({
    where: {
      provider_providerAccountId: {
        provider: "google",
        providerAccountId: "100000000000000000001",
      },
    },
    create: {
      userId: legacyUser.id,
      type: "oauth",
      provider: "google",
      providerAccountId: "100000000000000000001",
      access_token: "seed-access-token",
      token_type: "Bearer",
      scope: "openid email profile",
    },
    update: { userId: legacyUser.id },
  });

  // One active session row (useful if you switch to database sessions later).
  const sessionToken = "seed-session-token-demo-user";
  await prisma.session.upsert({
    where: { sessionToken },
    create: {
      sessionToken,
      userId: demoUser.id,
      expires: new Date(now + 30 * DAY),
    },
    update: { userId: demoUser.id, expires: new Date(now + 30 * DAY) },
  });

  // One verification token example.
  const identifier = "verify@rugpulltool";
  const token = `seed-verify-${randomUUID()}`;
  await prisma.verificationToken.deleteMany({ where: { identifier } });
  await prisma.verificationToken.create({
    data: { identifier, token, expires: new Date(now + DAY) },
  });

  // One historical confirmed payment (shows the Solana Pay intent shape).
  const paymentReference = "seed-payment-oneyear-demo";
  await prisma.payment.upsert({
    where: { reference: paymentReference },
    create: {
      userId: demoUser.id,
      plan: "ONE_YEAR",
      // Illustrative only: ~$2,000 at $150/SOL. Live checkouts use the real rate.
      amountLamports: BigInt(13_333_000_000),
      reference: paymentReference,
      status: "CONFIRMED",
      signature: "seed-signature-oneyear-demo",
      confirmedAt: new Date(now - 30 * DAY),
      expiresAt: new Date(now - 30 * DAY + 20 * 60 * 1000),
    },
    update: { userId: demoUser.id },
  });

  // Sample testimonials for /reviews. Replace with real customer reviews.
  const reviews = [
    {
      id: "seed-review-1",
      authorName: "Marcus T.",
      handle: "@marcusonchain",
      plan: "ONE_YEAR",
      rating: 5,
      title: "Caught a bad launch before I aped",
      body: "The radar flagged a token with an active mint authority minutes after it launched. I skipped it and watched it get drained the same day. The free radar alone is worth checking every morning.",
      featured: true,
      createdAt: new Date(now - 2 * DAY),
    },
    {
      id: "seed-review-2",
      authorName: "Lena K.",
      handle: "@lenabuilds",
      plan: "ONE_YEAR",
      rating: 5,
      title: "The cleanest launch flow I have used",
      body: "Image upload, metadata, dev buy and the pre-flight review are all in one place. I signed once and the token was live. No juggling five tabs or copying mint addresses around.",
      featured: true,
      createdAt: new Date(now - 5 * DAY),
    },
    {
      id: "seed-review-3",
      authorName: "Priya S.",
      handle: "@priyafinds",
      plan: "ONE_MONTH",
      rating: 5,
      title: "Started on the free radar",
      body: "I used the free radar for a while before paying for the 1-Month plan. It was obvious what I was getting, and the 30 days gave me room for more than one launch. Renewed afterwards.",
      featured: true,
      createdAt: new Date(now - 8 * DAY),
    },
    {
      id: "seed-review-4",
      authorName: "Deon R.",
      handle: "@deon_sol",
      plan: "ONE_YEAR",
      rating: 5,
      title: "Checkout was instant",
      body: "Paid with Solana Pay from Phantom and the plan unlocked before I switched tabs. No email confirmation loop, no waiting for an admin. Exactly how it should work.",
      featured: false,
      createdAt: new Date(now - 11 * DAY),
    },
    {
      id: "seed-review-5",
      authorName: "Kenji M.",
      handle: "@kenji_xyz",
      plan: "ONE_YEAR",
      rating: 4,
      title: "Accurate flags, would like more filters",
      body: "The risk flags have been reliable for me. I would like a few more filters on the radar table, but the token detail page gives me everything I need before a trade.",
      featured: false,
      createdAt: new Date(now - 14 * DAY),
    },
    {
      id: "seed-review-6",
      authorName: "Amara O.",
      handle: "@amaraonchain",
      plan: "ONE_YEAR",
      rating: 5,
      title: "No surprises before signing",
      body: "The pre-flight panel showing the exact dev buy is a small thing that matters a lot. I knew what I was signing before the wallet popped up. Positions page is just as clear.",
      featured: false,
      createdAt: new Date(now - 18 * DAY),
    },
    {
      id: "seed-review-7",
      authorName: "Tomas V.",
      handle: "@tomasv",
      plan: "ONE_YEAR",
      rating: 4,
      title: "Fast and documented",
      body: "Set up an account, connected Solflare and launched in one sitting. Support replied the same day when I had questions about fees.",
      featured: false,
      createdAt: new Date(now - 23 * DAY),
    },
    {
      id: "seed-review-8",
      authorName: "Nia B.",
      handle: "@niabuilds",
      plan: "ONE_MONTH",
      rating: 4,
      title: "Good term length",
      body: "One month was enough to launch, test the positions page and run a second campaign. I would have liked a reminder before expiry, but the plan did exactly what it said on the pricing page.",
      featured: false,
      createdAt: new Date(now - 27 * DAY),
    },
  ];

  for (const review of reviews) {
    await prisma.review.upsert({
      where: { id: review.id },
      create: { ...review, published: true },
      update: {
        authorName: review.authorName,
        handle: review.handle,
        plan: review.plan,
        rating: review.rating,
        title: review.title,
        body: review.body,
        featured: review.featured,
        published: true,
      },
    });
  }

  // Sample access requests from the sign-up tab.
  const referrals = [
    {
      id: "seed-referral-1",
      referrer: "@marcusonchain",
      discoverySource: "Telegram",
      contactHint: "DM @marcus",
      createdAt: new Date(now - DAY),
    },
    {
      id: "seed-referral-2",
      referrer: null,
      discoverySource: "X / Twitter",
      contactHint: null,
      createdAt: new Date(now - 2 * DAY),
    },
  ];

  for (const referral of referrals) {
    await prisma.referralRequest.upsert({
      where: { id: referral.id },
      create: referral,
      update: {
        referrer: referral.referrer,
        discoverySource: referral.discoverySource,
        contactHint: referral.contactHint,
      },
    });
  }

  const counts = {
    users: await prisma.user.count(),
    accounts: await prisma.account.count(),
    sessions: await prisma.session.count(),
    verificationTokens: await prisma.verificationToken.count(),
    payments: await prisma.payment.count(),
    reviews: await prisma.review.count(),
    referrals: await prisma.referralRequest.count(),
  };

  console.log("Seed complete:", counts);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
