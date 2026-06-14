import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !["SUPER_ADMIN", "PROJECT_MANAGER", "ENGINEER"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");

  let whereClause: any = {};
  if (projectId) {
    whereClause.projectId = projectId;
  }
  if (session.user.role === "ENGINEER") {
    whereClause.userId = session.user.id;
  }

  const logs = await prisma.activityLog.findMany({
    where: whereClause,
    include: {
      user: { select: { name: true, nameAr: true, role: true, avatar: true } },
      task: { select: { id: true, title: true, titleAr: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json(logs);
}
