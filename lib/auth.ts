import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { compare } from "bcryptjs";

import { prisma } from "@/lib/prisma";

const googleConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
);

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    ...(googleConfigured
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID as string,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
    CredentialsProvider({
      name: "Email",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase();
        const password = credentials?.password;
        if (!email || !password) return null;

        try {
          const user = await prisma.user.findUnique({ where: { email } });
          if (!user?.passwordHash) return null;
          if (user.disabled) return null;

          const valid = await compare(password, user.passwordHash);
          if (!valid) return null;

          return {
            id: user.id,
            email: user.email,
            name: user.name,
            image: user.image,
          };
        } catch {
          // Database unreachable: fail closed rather than 500 the login page.
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      // OAuth users are persisted here because we run JWT sessions with no adapter.
      if (account?.provider === "google" && user.email) {
        const email = user.email.toLowerCase();
        const existing = await prisma.user.findUnique({
          where: { email },
          select: { disabled: true },
        });
        if (existing?.disabled) return false;

        await prisma.user.upsert({
          where: { email },
          create: {
            email,
            name: user.name,
            image: user.image,
          },
          update: {
            name: user.name ?? undefined,
            image: user.image ?? undefined,
          },
        });
      }
      return true;
    },

    async jwt({ token, user }) {
      const email = (user?.email ?? token.email)?.toLowerCase();
      if (!email) return token;

      try {
        const dbUser = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            plan: true,
            planExpiresAt: true,
            role: true,
            disabled: true,
          },
        });
        if (dbUser) {
          token.role = dbUser.role;
          token.disabled = dbUser.disabled;
          // Disabled accounts fail closed: no id means API routes reject them.
          token.uid = dbUser.disabled ? undefined : dbUser.id;
          token.plan = dbUser.disabled ? "FREE" : dbUser.plan;
          token.planExpiresAt = dbUser.disabled
            ? null
            : dbUser.planExpiresAt?.getTime() ?? null;
        }
      } catch {
        // Leave the token untouched if the database is unavailable.
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        const plan = token.plan ?? "FREE";
        const disabled = token.disabled ?? false;
        const role = token.role ?? "USER";

        session.user.id = token.uid ?? "";
        session.user.plan = plan;
        session.user.role = role;
        session.user.isAdmin = !disabled && role === "ADMIN";
        session.user.disabled = disabled;
        session.user.entitled =
          !disabled &&
          plan !== "FREE" &&
          (token.planExpiresAt == null || token.planExpiresAt > Date.now());
      }
      return session;
    },
  },
};
