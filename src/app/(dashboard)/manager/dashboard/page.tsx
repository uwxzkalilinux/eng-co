import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

async function getDashboardData(userId: string) {
  const projects = await prisma.project.findMany({
    where: { assignments: { some: { userId } } },
    include: { zones: { include: { tasks: true } } },
  });

  const allTasks = await prisma.task.findMany({
    where: { zone: { project: { assignments: { some: { userId } } } } },
    include: {
      engineer: { select: { id: true, name: true, nameAr: true } },
      zone: { select: { name: true, nameAr: true } },
    },
  });

  const totalTasks = allTasks.length;
  const completed = allTasks.filter((t) => t.status === "COMPLETED").length;
  const overdue = allTasks.filter((t) => t.status === "OVERDUE").length;
  const inProgress = allTasks.filter((t) => t.status === "IN_PROGRESS").length;
  const pending = allTasks.filter((t) => t.status === "PENDING").length;
  const progress = totalTasks > 0 ? Math.round((completed / totalTasks) * 100) : 0;

  // Engineer performance
  const engineerMap: Record<string, { name: string; nameAr: string; total: number; completed: number; overdue: number }> = {};
  allTasks.forEach((task) => {
    const id = task.engineer.id;
    if (!engineerMap[id]) {
      engineerMap[id] = { name: task.engineer.name, nameAr: task.engineer.nameAr || task.engineer.name, total: 0, completed: 0, overdue: 0 };
    }
    engineerMap[id].total++;
    if (task.status === "COMPLETED") engineerMap[id].completed++;
    if (task.status === "OVERDUE") engineerMap[id].overdue++;
  });

  // Upcoming deadlines (next 7 days)
  const now = new Date();
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const upcoming = allTasks
    .filter((t) => t.endDate > now && t.endDate <= in7Days && t.status !== "COMPLETED")
    .sort((a, b) => a.endDate.getTime() - b.endDate.getTime())
    .slice(0, 5);

  const recentActivity = await prisma.activityLog.findMany({
    where: { project: { assignments: { some: { userId } } } },
    include: { user: { select: { name: true, nameAr: true, role: true } } },
    orderBy: { createdAt: "desc" },
    take: 8,
  });

  return {
    totalTasks, completed, overdue, inProgress, pending, progress,
    engineers: Object.values(engineerMap),
    upcoming,
    recentActivity,
    projects: projects.length,
  };
}

export default async function ManagerDashboard() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const data = await getDashboardData(session.user.id);

  const stats = [
    { label: "إجمالي الفقرات", value: data.totalTasks, icon: "📋", color: "from-blue-500/20 to-blue-600/10", border: "border-blue-500/20" },
    { label: "مكتملة", value: data.completed, icon: "✅", color: "from-green-500/20 to-green-600/10", border: "border-green-500/20" },
    { label: "متأخرة", value: data.overdue, icon: "⚠️", color: "from-red-500/20 to-red-600/10", border: "border-red-500/20" },
    { label: "قيد التنفيذ", value: data.inProgress, icon: "⚙️", color: "from-amber-500/20 to-amber-600/10", border: "border-amber-500/20" },
  ];

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">لوحة التحكم</h1>
        <p className="text-slate-400 text-sm mt-0.5">{data.projects} مشروع نشط</p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.label} className={`stat-card bg-gradient-to-br ${s.color} border ${s.border}`}>
            <div className="flex items-center justify-between mb-3">
              <span className="text-2xl">{s.icon}</span>
              <span className="text-3xl font-bold text-white">{s.value}</span>
            </div>
            <p className="text-slate-400 text-sm">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Progress Bar */}
      <div className="glass-card p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-white">نسبة الإنجاز الكلية</h2>
          <span className="text-amber-400 font-bold text-lg">{data.progress}%</span>
        </div>
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${data.progress}%` }} />
        </div>
        <div className="flex gap-4 mt-3 text-xs text-slate-500">
          <span>✅ مكتمل: {data.completed}</span>
          <span>⚙️ جاري: {data.inProgress}</span>
          <span>🕐 انتظار: {data.pending}</span>
          <span>⚠️ متأخر: {data.overdue}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Engineer Performance */}
        <div className="glass-card p-5">
          <h2 className="font-semibold text-white mb-4">أداء المهندسين</h2>
          <div className="space-y-3">
            {data.engineers.length === 0 && <p className="text-slate-500 text-sm">لا يوجد مهندسون مُسنَّدة لهم مهام</p>}
            {data.engineers.map((eng) => {
              const perf = eng.total > 0 ? Math.round((eng.completed / eng.total) * 100) : 0;
              return (
                <div key={eng.name}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-slate-700 flex items-center justify-center text-xs font-bold text-white">
                        {eng.nameAr.charAt(0)}
                      </div>
                      <span className="text-sm text-slate-300">{eng.nameAr}</span>
                      {eng.overdue > 0 && <span className="badge badge-overdue text-xs">{eng.overdue} متأخر</span>}
                    </div>
                    <span className="text-xs text-slate-400">{perf}% ({eng.completed}/{eng.total})</span>
                  </div>
                  <div className="progress-bar" style={{ height: "4px" }}>
                    <div className="progress-fill" style={{ width: `${perf}%`, background: eng.overdue > 0 ? "rgb(239 68 68)" : undefined }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Upcoming Deadlines */}
        <div className="glass-card p-5">
          <h2 className="font-semibold text-white mb-4">المواعيد القادمة (7 أيام)</h2>
          <div className="space-y-2">
            {data.upcoming.length === 0 && <p className="text-slate-500 text-sm">لا توجد مواعيد خلال 7 أيام</p>}
            {data.upcoming.map((task) => {
              const daysLeft = Math.ceil((task.endDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
              return (
                <div key={task.id} className="flex items-center justify-between p-3 rounded-xl bg-white/3 border border-white/5 hover:border-amber-500/20 transition-colors">
                  <div>
                    <p className="text-sm font-medium text-slate-200">{task.titleAr}</p>
                    <p className="text-xs text-slate-500">{task.zone.nameAr}</p>
                  </div>
                  <span className={`badge ${daysLeft <= 2 ? "badge-overdue" : "badge-medium"}`}>
                    {daysLeft} يوم
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="glass-card p-5">
        <h2 className="font-semibold text-white mb-4">النشاط الأخير</h2>
        <div className="space-y-2">
          {data.recentActivity.length === 0 && <p className="text-slate-500 text-sm">لا يوجد نشاط بعد</p>}
          {data.recentActivity.map((log) => (
            <div key={log.id} className="flex items-start gap-3 p-2 rounded-lg hover:bg-white/3 transition-colors">
              <div className="w-7 h-7 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400 flex-shrink-0 mt-0.5">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </div>
              <div className="flex-1">
                <p className="text-sm text-slate-300">{log.descriptionAr}</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {log.user.nameAr || log.user.name} • {new Date(log.createdAt).toLocaleDateString("ar-IQ")}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
