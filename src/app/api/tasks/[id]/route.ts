import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const task = await prisma.task.findUnique({
    where: { id },
    include: {
      zone: { include: { project: { select: { id: true, name: true, nameAr: true } } } },
      engineer: { select: { id: true, name: true, nameAr: true, avatar: true, email: true } },
      createdBy: { select: { id: true, name: true, nameAr: true } },
      customFields: { orderBy: { sortOrder: "asc" } },
      fieldValues: { include: { field: true, user: { select: { name: true, nameAr: true } } } },
      attachments: { include: { uploadedBy: { select: { name: true, nameAr: true } } }, orderBy: { createdAt: "desc" } },
      comments: { include: { author: { select: { id: true, name: true, nameAr: true, role: true, avatar: true } } }, orderBy: { createdAt: "asc" } },
      activityLogs: { include: { user: { select: { name: true, nameAr: true, role: true } } }, orderBy: { createdAt: "desc" }, take: 20 },
    },
  });

  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  if (session.user.role === "ENGINEER" && task.engineerId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(task);
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  const isMgrOrAdmin = ["SUPER_ADMIN", "PROJECT_MANAGER"].includes(session.user.role);
  const isAssignedEngineer = session.user.role === "ENGINEER" && task.engineerId === session.user.id;

  if (!isMgrOrAdmin && !isAssignedEngineer) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let updateData: any = {};

  if (isMgrOrAdmin) {
    const { startDate, endDate, ...rest } = body;
    updateData = { ...rest };
    if (startDate) updateData.startDate = new Date(startDate);
    if (endDate) {
      const oldEnd = task.endDate;
      updateData.endDate = new Date(endDate);
      if (oldEnd.toISOString() !== new Date(endDate).toISOString()) {
        await prisma.activityLog.create({
          data: {
            action: "TASK_DATE_CHANGED",
            description: `End date changed from ${oldEnd.toLocaleDateString()} to ${new Date(endDate).toLocaleDateString()}`,
            descriptionAr: `تم تغيير تاريخ الانتهاء من ${oldEnd.toLocaleDateString("ar-IQ")} إلى ${new Date(endDate).toLocaleDateString("ar-IQ")}`,
            metadata: { before: { endDate: oldEnd }, after: { endDate } },
            userId: session.user.id,
            taskId: id,
          },
        });
        await prisma.notification.create({
          data: {
            type: "DATE_MODIFIED",
            message: `Deadline for task "${task.title}" has been updated`,
            messageAr: `تم تحديث الموعد النهائي للفقرة "${task.titleAr}"`,
            userId: task.engineerId,
            taskId: task.id,
          },
        });
      }
    }
  }

  if (body.status && (isAssignedEngineer || isMgrOrAdmin)) {
    const oldStatus = task.status;
    updateData.status = body.status;
    if (body.status === "COMPLETED") updateData.completedAt = new Date();
    await prisma.activityLog.create({
      data: {
        action: "STATUS_CHANGED",
        description: `Status changed from ${oldStatus} to ${body.status}`,
        descriptionAr: `تم تغيير الحالة من "${oldStatus}" إلى "${body.status}"`,
        metadata: { before: { status: oldStatus }, after: { status: body.status } },
        userId: session.user.id,
        taskId: id,
      },
    });
  }

  const updated = await prisma.task.update({ where: { id }, data: updateData });
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session || !["SUPER_ADMIN", "PROJECT_MANAGER"].includes(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.task.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
