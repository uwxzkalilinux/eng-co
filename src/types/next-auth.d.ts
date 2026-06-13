import { Role } from "@prisma/client";
import "next-auth";

declare module "next-auth" {
  interface User {
    id: string;
    role: Role;
    nameAr: string | null;
    avatar: string | null;
  }

  interface Session {
    user: {
      id: string;
      name: string;
      nameAr: string | null;
      email: string;
      role: Role;
      avatar: string | null;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: Role;
    nameAr: string | null;
    avatar: string | null;
  }
}
