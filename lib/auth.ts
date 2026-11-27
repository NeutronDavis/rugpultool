import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { compare } from "bcryptjs";

import { prisma } from "@/lib/prisma";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Username and license key",
      credentials: {
        username: { label: "Username", type: "text" },
        licenseKey: { label: "License key", type: "password" },
      },
      async authorize(credentials) {
        const username = credentials?.username?.trim().toLowerCase();
        const licenseKey = credentials?.licenseKey;
        if (!username || !licenseKey) return null;

        try {
          const user = await prisma.user.findUnique({ where: { username } });
          if (!user?.licenseKeyHash) return null;
          if (user.disabled) return null;

          const valid = await compare(licenseKey, user.licenseKeyHash);
          if (!valid) return null;

          return {
            id: user.id,
            name: user.name,
            email: user.email,
          };
        } catch {
          // Database unreachable: fail closed rather than 500 the login page.
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      // On the first call `user` is the row returned by authorize(). Afterwards
      // the token carries the id, so the database is still the source of truth.
      const uid = (user as { id?: string } | undefined)?.id ?? token.uid;
      if (!uid) return token;

      try {
        const dbUser = await prisma.user.findUnique({
          where: { id: uid },
          select: {
            id: true,
            username: true,
            plan: true,
            planExpiresAt: true,
            role: true,
            disabled: true,
          },
        });
        if (dbUser) {
          token.uid = dbUser.id;
          token.username = dbUser.username;
          token.role = dbUser.role;
          token.disabled = dbUser.disabled;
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
        session.user.username = token.username ?? null;
        session.user.plan = plan;
        session.user.role = role;
        session.user.isAdmin = !disabled && role === "ADMIN";
        session.user.disabled = disabled;
        session.user.entitled =
          !disabled &&
          plan !== "FREE" &&
          token.planExpiresAt != null &&
          token.planExpiresAt > Date.now();
      }
      return session;
    },
  },
};
