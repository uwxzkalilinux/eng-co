import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

const ACTION_ICON: Record<string, string> = {
  TASK_CREATED: "📋",
  TASK_DATE_CHANGED: "📅",
  STATUS_CHANGED: "🔄",
  ATTACHMENT_UPLOADED: "📎",
  TASK_OVERDUE_AUTO: "⚠️",
  DEFAULT: "📝",
};

const ACTION_COLOR: Record<string, string> = {
  TASK_CREATED: "bg-blue-500/10 border-blue-500/20 text-blue-400",
  TASK_DATE_CHANGED: "bg-purple-500/10 border-purple-500/20 text-purple-400",
  STATUS_CHANGED: "bg-amber-500/10 border-amber-500/20 text-amber-400",
  ATTACHMENT_UPLOADED: "bg-green-500/10 border-green-500/20 text-green-400",
  TASK_OVERDUE_AUTO: "bg-red-500/10 border-red-500/20 text-red-400",
  DEFAULT: "bg-slate-500/10 border-slate-500/20 text-slate-400",
};

export default async function ActivityPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const logs = await prisma.activityLog.findMany({
    where:
      session.user.role === "SUPER_ADMIN"
        ? {}
        : { project: { assignments: { some: { userId: session.user.id } } } },
    include: {
      user: { select: { name: true, nameAr: true, role: true } },
      task: { select: { id: true, title: true, titleAr: true } },
      project: { select: { nameAr: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  // Group by date
  const grouped: Record<string, typeof logs> = {};
  logs.forEach((log) => {
    const date = new Date(log.createdAt).toLocaleDateString("ar-IQ", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
    if (!grouped[date]) grouped[date] = [];
    grouped[date].push(log);
  });

  const ROLE_LABEL: Record<string, string> = { SUPER_ADMIN: "المدير العام", PROJECT_MANAGER: "مدير المشروع", ENGINEER: "مهندس" };

  return (
    <div className="animate-fade-in max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">سجل النشاط</h1>
        <p className="text-slate-400 text-sm mt-0.5">آخر {logs.length} عملية مسجّلة</p>
      </div>

      {Object.keys(grouped).length === 0 ? (
        <div className="glass-card p-16 text-center">
          <p className="text-4xl mb-3">📋</p>
          <p className="text-slate-500">لا يوجد نشاط مسجّل بعد</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([date, dateLogs]) => (
            <div key={date}>
              <div className="flex items-center gap-3 mb-3">
                <div className="h-px flex-1 bg-white/5" />
                <span className="text-xs text-slate-500 font-medium px-3 py-1 rounded-full bg-white/3 border border-white/5">{date}</span>
                <div className="h-px flex-1 bg-white/5" />
              </div>

              <div className="space-y-2">
                {dateLogs.map((log) => {
                  const icon = ACTION_ICON[log.action] ?? ACTION_ICON.DEFAULT;
                  const color = ACTION_COLOR[log.action] ?? ACTION_COLOR.DEFAULT;
                  return (
                    <div key={log.id} className="glass-card p-4 flex items-start gap-3">
                      <div className={`w-9 h-9 rounded-xl border flex items-center justify-center text-base flex-shrink-0 ${color}`}>
                        {icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-slate-200">{log.descriptionAr}</p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5">
                          <span className="text-xs text-slate-500">
                            👤 {log.user.nameAr || log.user.name}
                            <span className="text-slate-600 mr-1">({ROLE_LABEL[log.user.role]})</span>
                          </span>
                          {log.project && <span className="text-xs text-slate-600">🏗️ {log.project.nameAr}</span>}
                          {log.task && <span className="text-xs text-amber-600/70">📋 {log.task.titleAr}</span>}
                          <span className="text-xs text-slate-600 mr-auto">
                            {new Date(log.createdAt).toLocaleTimeString("ar-IQ", { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
