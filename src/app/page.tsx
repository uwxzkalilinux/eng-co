import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ROLE_HOME } from "@/lib/rbac";
import { Role } from "@prisma/client";

// Root "/" redirects to the user's panel based on their role
export default async function Home() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  const home = ROLE_HOME[session.user.role as Role];
  redirect(home);
}
