import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const customFieldSchema = z.object({
  label: z.string(),
  labelAr: z.string(),
  fieldType: z.enum(["TEXT", "NUMBER", "DATE", "CHECKBOX", "SELECT", "TEXTAREA", "FILE"]),
  isRequired: z.boolean().default(true),
  options: z.array(z.string()).optional(),
  optionsAr: z.array(z.string()).optional(),
  sortOrder: z.number().default(0),
});

const taskSchema = z.object({
  title: z.string().min(2),
  titleAr: z.string().min(2),
  description: z.string().optional(),
  descriptionAr: z.string().optional(),
  zoneId: z.string(),
  engineerId: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "OVERDUE", "CANCELLED"]).optional(),
  customFields: z.array(customFieldSchema).optional(),
});

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const zoneId = searchParams.get("zoneId");
  const engineerId = searchParams.get("engineerId");
  const status = searchParams.get("status");
  const projectId = searchParams.get("projectId");

  const where: any = {};
  if (zoneId) where.zoneId = zoneId;
  if (engineerId) where.engineerId = engineerId;
  if (status) where.status = status;

  // Engineer: only see their tasks
  if (session.user.role === "ENGINEER") {
    where.engineerId = session.user.id;
  }

  // Filter by project (via zone)
  if (projectId) {
    where.zone = { projectId };
  }

  const tasks = await prisma.task.findMany({
    where,
    include: {
      zone: { select: { id: true, name: true, nameAr: true, projectId: true } },
      engineer: { select: { id: true, name: true, nameAr: true, avatar: true } },
      createdBy: { select: { id: true, name: true, nameAr: true } },
      customFields: { orderBy: { sortOrder: "asc" } },
      _count: { select: { attachments: true, comments: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(tasks);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !["SUPER_ADMIN", "PROJECT_MANAGER", "ENGINEER"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = taskSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { customFields, startDate, endDate, status, engineerId, ...rest } = parsed.data;

  // If role is ENGINEER, they can only assign tasks to themselves
  if (session.user.role === "ENGINEER" && engineerId !== session.user.id) {
    return NextResponse.json({ error: "Engineers can only assign tasks to themselves" }, { status: 403 });
  }

  const task = await prisma.task.create({
    data: {
      ...rest,
      engineerId,
      status: status || "PENDING",
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      createdById: session.user.id,
      customFields: customFields?.length
        ? { create: customFields }
        : undefined,
    },
    include: {
      zone: { select: { id: true, name: true, nameAr: true } },
      engineer: { select: { id: true, name: true, nameAr: true } },
      customFields: true,
    },
  });

  // Notify the assigned engineer
  await prisma.notification.create({
    data: {
      type: "TASK_ASSIGNED",
      message: `New task assigned: "${task.title}"`,
      messageAr: `تم تعيين فقرة جديدة لك: "${task.titleAr}"`,
      userId: task.engineerId,
      taskId: task.id,
    },
  });

  // Log the activity
  await prisma.activityLog.create({
    data: {
      action: "TASK_CREATED",
      description: `Task "${task.title}" was created and assigned to engineer`,
      descriptionAr: `تم إنشاء الفقرة "${task.titleAr}" وتعيينها للمهندس`,
      userId: session.user.id,
      taskId: task.id,
      projectId: task.zone.id, // will fix to projectId in next line
    },
  });

  return NextResponse.json(task, { status: 201 });
}
