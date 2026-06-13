import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateProjectSchema = z.object({
  name: z.string().min(2).optional(),
  nameAr: z.string().min(2).optional(),
  description: z.string().optional(),
  descriptionAr: z.string().optional(),
  location: z.string().optional(),
  locationAr: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  userIds: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
});

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "PROJECT_MANAGER")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const project = await prisma.project.findUnique({
    where: { id },
    include: { assignments: true },
  });

  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (session.user.role === "PROJECT_MANAGER" && !project.assignments.some((a) => a.userId === session.user.id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = updateProjectSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { userIds, startDate, endDate, ...rest } = parsed.data;
  
  let finalUserIds = userIds;
  if (session.user.role === "PROJECT_MANAGER" && finalUserIds && !finalUserIds.includes(session.user.id)) {
    finalUserIds.push(session.user.id);
  }

  const updated = await prisma.project.update({
    where: { id },
    data: {
      ...rest,
      ...(startDate && { startDate: new Date(startDate) }),
      ...(endDate && { endDate: new Date(endDate) }),
      ...(finalUserIds && {
        assignments: {
          deleteMany: {},
          create: finalUserIds.map((uid) => ({ userId: uid })),
        },
      }),
    },
    include: {
      assignments: { include: { user: { select: { id: true, name: true, nameAr: true, role: true } } } },
      _count: { select: { zones: true } },
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "PROJECT_MANAGER")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const project = await prisma.project.findUnique({
    where: { id },
    include: { assignments: true },
  });

  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (session.user.role === "PROJECT_MANAGER" && !project.assignments.some((a) => a.userId === session.user.id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.project.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
