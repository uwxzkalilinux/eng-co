import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { body: commentBody } = await req.json();
  if (!commentBody?.trim()) return NextResponse.json({ error: "Comment body is required" }, { status: 400 });

  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  const isAllowed = ["SUPER_ADMIN", "PROJECT_MANAGER"].includes(session.user.role) || task.engineerId === session.user.id;
  if (!isAllowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const comment = await prisma.comment.create({
    data: { body: commentBody, taskId: id, authorId: session.user.id },
    include: { author: { select: { id: true, name: true, nameAr: true, role: true, avatar: true } } },
  });

  const notifyUserId = session.user.role === "ENGINEER" ? task.createdById : task.engineerId;
  await prisma.notification.create({
    data: {
      type: "COMMENT_ADDED",
      message: `New comment on task "${task.title}"`,
      messageAr: `تعليق جديد على الفقرة "${task.titleAr}"`,
      userId: notifyUserId,
      taskId: task.id,
    },
  });

  return NextResponse.json(comment, { status: 201 });
}
