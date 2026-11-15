import { withAuth } from "next-auth/middleware";

// Launch, Positions and Admin are the protected surface: no session (or a
// disabled account) gets no entry. Admin role checks still happen server-side.
export default withAuth({
  pages: { signIn: "/login" },
  callbacks: {
    authorized: ({ token }) => Boolean(token) && !token?.disabled,
  },
});

export const config = {
  matcher: [
    "/launch",
    "/launch/:path*",
    "/portfolio",
    "/portfolio/:path*",
    "/admin",
    "/admin/:path*",
  ],
};
