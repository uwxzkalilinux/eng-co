import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// This route is called nightly by Vercel Cron (configured in vercel.json)
// It auto-flags tasks as OVERDUE when their endDate has passed.
export async function GET(req: NextRequest) {
  // Verify the request comes from Vercel Cron (security check)
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();

  // Find all tasks that are past deadline and NOT completed
  const overdueTasks = await prisma.task.findMany({
    where: {
      endDate: { lt: now },
      status: { notIn: ["COMPLETED", "OVERDUE"] },
    },
    include: {
      engineer: { select: { id: true, name: true, nameAr: true } },
      zone: { select: { projectId: true, nameAr: true, name: true } },
    },
  });

  if (overdueTasks.length === 0) {
    return NextResponse.json({ message: "No overdue tasks found.", count: 0 });
  }

  // Bulk update status to OVERDUE
  const taskIds = overdueTasks.map((t) => t.id);
  await prisma.task.updateMany({
    where: { id: { in: taskIds } },
    data: { status: "OVERDUE", timeStatus: "OVERDUE" },
  });

  // Create activity logs + notifications for each overdue task
  const activityLogData = overdueTasks.map((task) => ({
    action: "TASK_OVERDUE_AUTO",
    description: `Task "${task.title}" was automatically marked as Overdue by the system (deadline: ${task.endDate.toLocaleDateString()})`,
    descriptionAr: `تم تحديد الفقرة "${task.titleAr}" تلقائياً كـ "متأخرة" بواسطة النظام (الموعد النهائي: ${task.endDate.toLocaleDateString("ar-IQ")})`,
    metadata: {
      before: { status: task.status },
      after: { status: "OVERDUE" },
      deadline: task.endDate,
    },
    userId: task.engineerId,
    taskId: task.id,
    projectId: task.zone.projectId,
  }));

  const notificationData = overdueTasks.map((task) => ({
    type: "TASK_OVERDUE" as const,
    message: `Your task "${task.title}" is now overdue!`,
    messageAr: `الفقرة "${task.titleAr}" في منطقة ${task.zone.nameAr} قد تجاوزت الموعد النهائي!`,
    userId: task.engineerId,
    taskId: task.id,
  }));

  await Promise.all([
    prisma.activityLog.createMany({ data: activityLogData }),
    prisma.notification.createMany({ data: notificationData }),
  ]);

  console.log(`[CRON] Marked ${overdueTasks.length} tasks as OVERDUE at ${now.toISOString()}`);

  return NextResponse.json({
    message: `Successfully marked ${overdueTasks.length} task(s) as overdue.`,
    count: overdueTasks.length,
    taskIds,
  });
}
