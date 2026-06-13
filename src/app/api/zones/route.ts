import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const zoneSchema = z.object({
  name: z.string().min(2),
  nameAr: z.string().min(2),
  description: z.string().optional(),
  projectId: z.string(),
  engineerIds: z.array(z.string()).optional(),
});

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");

  const where: any = projectId ? { projectId } : {};

  if (session.user.role === "ENGINEER") {
    where.project = { assignments: { some: { userId: session.user.id } } };
  }

  const zones = await prisma.zone.findMany({
    where,
    include: {
      engineers: { include: { user: { select: { id: true, name: true, nameAr: true, email: true } } } },
      _count: { select: { tasks: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(zones);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !["SUPER_ADMIN", "PROJECT_MANAGER"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = zoneSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { engineerIds, ...rest } = parsed.data;

  const zone = await prisma.zone.create({
    data: {
      ...rest,
      engineers: engineerIds?.length
        ? { create: engineerIds.map((userId) => ({ userId })) }
        : undefined,
    },
    include: {
      engineers: { include: { user: { select: { id: true, name: true, nameAr: true } } } },
    },
  });

  return NextResponse.json(zone, { status: 201 });
}
