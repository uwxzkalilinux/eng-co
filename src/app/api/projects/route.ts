import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const projectSchema = z.object({
  name: z.string().min(2),
  nameAr: z.string().min(2),
  description: z.string().optional(),
  descriptionAr: z.string().optional(),
  location: z.string().optional(),
  locationAr: z.string().optional(),
  startDate: z.string(),
  endDate: z.string(),
  userIds: z.array(z.string()).optional(),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let projects;

  if (session.user.role === "SUPER_ADMIN") {
    projects = await prisma.project.findMany({
      include: {
        assignments: { include: { user: { select: { id: true, name: true, nameAr: true, role: true } } } },
        _count: { select: { zones: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  } else if (session.user.role === "PROJECT_MANAGER" || session.user.role === "ENGINEER") {
    projects = await prisma.project.findMany({
      where: { assignments: { some: { userId: session.user.id } } },
      include: {
        assignments: { include: { user: { select: { id: true, name: true, nameAr: true, role: true } } } },
        _count: { select: { zones: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  } else {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(projects);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "PROJECT_MANAGER")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = projectSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { userIds, startDate, endDate, ...rest } = parsed.data;
  
  // Ensure PM is always added to their own project
  let finalUserIds = userIds || [];
  if (session.user.role === "PROJECT_MANAGER" && !finalUserIds.includes(session.user.id)) {
    finalUserIds.push(session.user.id);
  }

  const project = await prisma.project.create({
    data: {
      ...rest,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      assignments: finalUserIds.length > 0
        ? { create: finalUserIds.map((userId) => ({ userId })) }
        : undefined,
      zones: {
        create: {
          name: "Main Site",
          nameAr: "الموقع بالكامل",
          engineers: finalUserIds.length > 0
            ? { create: finalUserIds.map((userId) => ({ userId })) }
            : undefined,
        }
      }
    },
    include: {
      assignments: { include: { user: { select: { id: true, name: true, nameAr: true, role: true } } } },
    },
  });

  return NextResponse.json(project, { status: 201 });
}
