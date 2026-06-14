"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSession } from "next-auth/react";

const STATUS_LABELS: Record<string, string> = { PENDING: "قيد الانتظار", IN_PROGRESS: "قيد التنفيذ", COMPLETED: "مكتمل", OVERDUE: "متأخر", CANCELLED: "ملغى" };
const STATUS_BADGE: Record<string, string> = { PENDING: "badge-pending", IN_PROGRESS: "badge-in-progress", COMPLETED: "badge-completed", OVERDUE: "badge-overdue", CANCELLED: "bg-slate-500/20 text-slate-400 border-slate-500/30" };
const PRIORITY_LABELS: Record<string, string> = { LOW: "منخفضة", MEDIUM: "متوسطة", HIGH: "عالية", CRITICAL: "حرجة" };

export default function EngineerTasksPage() {
  const { data: session } = useSession();
  const [tasks, setTasks] = useState<any[]>([]);
  const [zones, setZones] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "", titleAr: "", descriptionAr: "",
    zoneId: "", status: "COMPLETED", priority: "MEDIUM",
  });

  useEffect(() => { fetchTasks(); }, []);

  async function fetchTasks() {
    const [tRes, zRes] = await Promise.all([fetch("/api/tasks"), fetch("/api/zones")]);
    if (tRes.ok) setTasks(await tRes.json());
    if (zRes.ok) setZones(await zRes.json());
    setLoading(false);
  }

  async function handleCreate() {
    if (!form.titleAr.trim() || !form.zoneId) {
      alert("يرجى تعبئة جميع الحقول الإجبارية المشار إليها بعلامة (*)");
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      title: form.title || form.titleAr, // Default English title to Arabic if empty
      engineerId: session?.user?.id,
      startDate: new Date().toISOString(),
      endDate: new Date().toISOString(), // Since it's completed immediately usually
    };
    
    const res = await fetch("/api/tasks", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (res.ok) {
      setShowCreate(false);
      setForm({ title: "", titleAr: "", descriptionAr: "", zoneId: "", status: "COMPLETED", priority: "MEDIUM" });
      alert("تم إضافة الفقرة بنجاح ✅");
      fetchTasks();
    } else {
      const data = await res.json();
      alert("حدث خطأ أثناء الإنشاء. يرجى التأكد من ملء جميع الحقول المطلوبة.\n" + (data.error || ""));
    }
  }

  const filtered = filterStatus ? tasks.filter((t) => t.status === filterStatus) : tasks;

  const grouped = filtered.reduce((acc, task) => {
    const zone = task.zone.nameAr;
    if (!acc[zone]) acc[zone] = [];
    acc[zone].push(task);
    return acc;
  }, {} as Record<string, any[]>);

  return (
    <div className="animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">فقراتي</h1>
          <p className="text-slate-400 text-sm mt-0.5">
            مرحباً {session?.user.nameAr || session?.user.name} — {tasks.length} فقرة مُسنَّدة إليك
          </p>
        </div>
        <div className="flex gap-3">
          <select className="input w-32" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">الكل</option>
            <option value="PENDING">انتظار</option>
            <option value="IN_PROGRESS">جاري</option>
            <option value="COMPLETED">مكتمل</option>
            <option value="OVERDUE">متأخر</option>
            <option value="CANCELLED">ملغى</option>
          </select>
          <button onClick={() => setShowCreate(true)} className="btn btn-primary">
            + إضافة فقرة 
          </button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {[
          { label: "الكل", count: tasks.length, color: "text-slate-300" },
          { label: "جاري", count: tasks.filter((t) => t.status === "IN_PROGRESS").length, color: "text-blue-400" },
          { label: "مكتمل", count: tasks.filter((t) => t.status === "COMPLETED").length, color: "text-green-400" },
          { label: "متأخر", count: tasks.filter((t) => t.status === "OVERDUE").length, color: "text-red-400" },
        ].map((s) => (
          <div key={s.label} className="glass-card p-3 text-center">
            <p className={`text-2xl font-bold ${s.color}`}>{s.count}</p>
            <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Tasks Grouped by Zone */}
      {loading ? (
        <div className="text-center text-slate-500 py-20">جاري التحميل...</div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([zoneName, zoneTasks]) => (
            <div key={zoneName}>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-2 h-2 rounded-full bg-amber-400" />
                <h2 className="text-sm font-semibold text-amber-400 uppercase tracking-widest">{zoneName}</h2>
                <div className="flex-1 h-px bg-white/5" />
              </div>
              <div className="grid gap-2">
                {(zoneTasks as any[]).map((task) => {
                  const isOverdue = new Date(task.endDate) < new Date() && task.status !== "COMPLETED";
                  const daysLeft = Math.ceil((new Date(task.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                  return (
                    <Link key={task.id} href={`/engineer/tasks/${task.id}`}
                      className="glass-card glass-card-hover p-4 flex items-center gap-4 group cursor-pointer">
                      {/* Priority stripe */}
                      <div className={`w-1 h-10 rounded-full flex-shrink-0 ${task.priority === "CRITICAL" ? "bg-red-500" : task.priority === "HIGH" ? "bg-orange-500" : task.priority === "MEDIUM" ? "bg-amber-400" : "bg-slate-600"}`} />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`badge ${STATUS_BADGE[task.status]}`}>{STATUS_LABELS[task.status]}</span>
                          {task.customFields.length > 0 && (
                            <span className="badge badge-pending text-xs">📝 {task.customFields.length} حقل</span>
                          )}
                        </div>
                        <h3 className="font-semibold text-white group-hover:text-amber-400 transition-colors text-sm">{task.titleAr}</h3>
                      </div>

                      <div className="text-right flex-shrink-0">
                        <div className={`text-sm font-medium ${isOverdue ? "text-red-400" : daysLeft <= 3 ? "text-amber-400" : "text-slate-400"}`}>
                          {isOverdue ? `متأخر ${Math.abs(daysLeft)} يوم` : daysLeft === 0 ? "اليوم!" : `${daysLeft} يوم`}
                        </div>
                        <p className="text-xs text-slate-600">{new Date(task.endDate).toLocaleDateString("ar-IQ")}</p>
                      </div>

                      <svg className="w-4 h-4 text-slate-600 group-hover:text-amber-400 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="glass-card p-12 text-center text-slate-500">لا توجد فقرات</div>
          )}
        </div>
      )}

      {/* Create Task Modal */}
      {showCreate && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm overflow-hidden">
          <div className="glass-card w-full max-w-3xl max-h-[95vh] flex flex-col p-4 sm:p-6 animate-fade-in">
            <h2 className="text-lg font-bold text-white mb-4 flex-shrink-0">إضافة فقرة جديدة أنجزتها</h2>
            <div className="space-y-4 overflow-y-auto flex-1 pr-1 custom-scrollbar">
              <div>
                <label className="text-xs text-slate-400 mb-1 block">اسم الفقرة *</label>
                <input className="input" value={form.titleAr} onChange={e => setForm({ ...form, titleAr: e.target.value })} placeholder="مثال: تركيب أبواب إضافية" />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">تفاصيل إضافية</label>
                <textarea className="input min-h-[80px]" value={form.descriptionAr} onChange={e => setForm({ ...form, descriptionAr: e.target.value })} placeholder="اذكر أي تفاصيل إضافية تمت..." />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">المنطقة التابعة لها *</label>
                <select className="input" value={form.zoneId} onChange={e => setForm({ ...form, zoneId: e.target.value })}>
                  <option value="">اختر المنطقة</option>
                  {zones.map(z => (
                    <option key={z.id} value={z.id}>{z.project?.nameAr || ''} - {z.nameAr}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">الحالة</label>
                  <select className="input" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                    <option value="COMPLETED">مكتمل ✅</option>
                    <option value="IN_PROGRESS">قيد التنفيذ ⏳</option>
                    <option value="PENDING">بالانتظار ⏱️</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">الأهمية</label>
                  <select className="input" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
                    <option value="LOW">منخفضة</option>
                    <option value="MEDIUM">متوسطة</option>
                    <option value="HIGH">عالية</option>
                    <option value="CRITICAL">حرجة</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-4 pt-4 border-t border-white/10 flex-shrink-0">
              <button className="btn btn-primary flex-1 py-3" onClick={handleCreate} disabled={saving}>
                {saving ? "جاري الإضافة..." : "إضافة"}
              </button>
              <button className="btn btn-secondary flex-1 py-3" onClick={() => setShowCreate(false)}>إلغاء</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
