import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { canAccess, ROLE_HOME } from "@/lib/rbac";
import { Role } from "@prisma/client";

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const pathname = req.nextUrl.pathname;

    if (!token) {
      return NextResponse.redirect(new URL("/login", req.url));
    }

    const role = token.role as Role;

    // Check route access
    if (!canAccess(role, pathname)) {
      // Redirect to the user's home panel on unauthorized access
      return NextResponse.redirect(new URL(ROLE_HOME[role], req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized({ token }) {
        return !!token;
      },
    },
  }
);

// Protect all dashboard routes
export const config = {
  matcher: ["/admin/:path*", "/manager/:path*", "/engineer/:path*"],
};
