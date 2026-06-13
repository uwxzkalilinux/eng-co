"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

const STATUS_LABELS: Record<string, string> = { PENDING: "قيد الانتظار", IN_PROGRESS: "قيد التنفيذ", COMPLETED: "مكتمل", OVERDUE: "متأخر", CANCELLED: "ملغى" };
const STATUS_BADGE: Record<string, string> = { PENDING: "badge-pending", IN_PROGRESS: "badge-in-progress", COMPLETED: "badge-completed", OVERDUE: "badge-overdue", CANCELLED: "bg-slate-500/20 text-slate-400 border-slate-500/30" };

export default function EngineerTaskDetail() {
  const { id } = useParams<{ id: string }>();
  const [task, setTask] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [savingFields, setSavingFields] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [comment, setComment] = useState("");
  const [sendingComment, setSendingComment] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => { fetchTask(); }, [id]);

  async function fetchTask() {
    const res = await fetch(`/api/tasks/${id}`);
    if (res.ok) {
      const data = await res.json();
      setTask(data);
      // Pre-fill existing values
      const vals: Record<string, string> = {};
      data.fieldValues.forEach((fv: any) => { vals[fv.fieldId] = fv.value; });
      setFieldValues(vals);
    }
    setLoading(false);
  }

  async function updateStatus(newStatus: string) {
    setUpdatingStatus(true);
    await fetch(`/api/tasks/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: newStatus }) });
    setUpdatingStatus(false);
    fetchTask();
  }

  async function saveFieldValues() {
    setSavingFields(true);
    const values = Object.entries(fieldValues).map(([fieldId, value]) => ({ fieldId, value }));
    await fetch(`/api/tasks/${id}/fields`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ values }) });
    setSavingFields(false);
    fetchTask();
  }

  async function submitComment() {
    if (!comment.trim()) return;
    setSendingComment(true);
    const res = await fetch(`/api/tasks/${id}/comments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: comment }) });
    setSendingComment(false);
    if (res.ok) {
      setComment("");
      fetchTask();
    } else {
      const data = await res.json();
      alert("لم يتم إرسال الملاحظة: " + (data.error || "خطأ غير معروف"));
    }
  }

  async function uploadFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    await fetch(`/api/tasks/${id}/attachments`, { method: "POST", body: fd });
    setUploading(false);
    fetchTask();
  }

  function renderFieldInput(field: any) {
    const value = fieldValues[field.id] || "";
    const onChange = (val: string) => setFieldValues((p) => ({ ...p, [field.id]: val }));

    switch (field.fieldType) {
      case "NUMBER":
        return <input type="number" className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder="أدخل رقماً" dir="ltr" />;
      case "DATE":
        return <input type="date" className="input" value={value} onChange={(e) => onChange(e.target.value)} dir="ltr" />;
      case "CHECKBOX":
        return (
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={value === "true"} onChange={(e) => onChange(e.target.checked ? "true" : "false")} className="w-4 h-4 rounded" />
            <span className="text-sm text-slate-300">{value === "true" ? "نعم ✓" : "لا"}</span>
          </label>
        );
      case "TEXTAREA":
        return <textarea className="input resize-none" rows={3} value={value} onChange={(e) => onChange(e.target.value)} placeholder="أدخل النص هنا..." />;
      case "SELECT":
        const optionsAr = field.optionsAr || field.options || [];
        return (
          <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">اختر...</option>
            {optionsAr.map((opt: string, i: number) => <option key={i} value={opt}>{opt}</option>)}
          </select>
        );
      default:
        return <input type="text" className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder="أدخل النص..." />;
    }
  }

  if (loading) return <div className="text-center text-slate-500 py-20">جاري التحميل...</div>;
  if (!task) return <div className="text-center text-red-400 py-20">الفقرة غير موجودة</div>;

  const isOverdue = new Date(task.endDate) < new Date() && task.status !== "COMPLETED";
  const daysLeft = Math.ceil((new Date(task.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));

  return (
    <div className="animate-fade-in space-y-5 max-w-3xl">
      {/* Header */}
      <div className="glass-card p-5">
        <div className="flex items-start gap-4">
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className={`badge ${STATUS_BADGE[task.status]}`}>{STATUS_LABELS[task.status]}</span>
              {isOverdue && <span className="badge badge-overdue animate-pulse-glow">⚠️ تجاوزت الموعد النهائي</span>}
            </div>
            <h1 className="text-xl font-bold text-white">{task.titleAr}</h1>
            {task.descriptionAr && <p className="text-slate-400 text-sm mt-1">{task.descriptionAr}</p>}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">تغيير الحالة:</span>
            <select
              className="input w-36 text-sm"
              value={task.status}
              disabled={updatingStatus}
              onChange={(e) => updateStatus(e.target.value)}
            >
              <option value="PENDING">بالانتظار ⏱️</option>
              <option value="IN_PROGRESS">قيد التنفيذ ⏳</option>
              <option value="COMPLETED">مكتمل ✅</option>
              <option value="CANCELLED">ملغى ❌</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-white/5">
          <div>
            <p className="text-xs text-slate-500">المنطقة</p>
            <p className="text-sm text-white font-medium mt-0.5">{task.zone.nameAr}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">تاريخ البداية</p>
            <p className="text-sm text-white font-medium mt-0.5">{new Date(task.startDate).toLocaleDateString("ar-IQ")}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">الموعد النهائي</p>
            <p className={`text-sm font-medium mt-0.5 ${isOverdue ? "text-red-400" : daysLeft <= 3 ? "text-amber-400" : "text-white"}`}>
              {new Date(task.endDate).toLocaleDateString("ar-IQ")}
              {!isOverdue && task.status !== "COMPLETED" && <span className="text-xs mr-1">({daysLeft} يوم)</span>}
            </p>
          </div>
        </div>
      </div>

      {/* Custom Fields Form */}
      {task.customFields.length > 0 && (
        <div className="glass-card p-5">
          <h2 className="font-semibold text-white mb-4">بيانات إنجاز الفقرة</h2>
          <div className="space-y-4">
            {task.customFields.map((field: any) => (
              <div key={field.id}>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  {field.labelAr}
                  {field.isRequired && <span className="text-red-400 mr-1">*</span>}
                  <span className="text-xs text-slate-600 mr-2">({field.label})</span>
                </label>
                {renderFieldInput(field)}
              </div>
            ))}
          </div>
          <button className="btn btn-primary w-full mt-4" onClick={saveFieldValues} disabled={savingFields}>
            {savingFields ? "جاري الحفظ..." : "💾 حفظ البيانات"}
          </button>
        </div>
      )}

      {/* Proof of Work Upload */}
      <div className="glass-card p-5">
        <h2 className="font-semibold text-white mb-4">دليل الإنجاز ({task.attachments.length} ملف)</h2>
        <div className="grid grid-cols-2 gap-2 mb-4">
          {task.attachments.map((att: any) => (
            <a key={att.id} href={att.url} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 p-2.5 rounded-xl bg-white/3 border border-white/5 hover:border-amber-500/20 transition-colors group">
              <span className="text-lg">{att.fileType.includes("pdf") ? "📄" : "🖼️"}</span>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-slate-300 group-hover:text-amber-400 truncate">{att.filename}</p>
                <p className="text-xs text-slate-600">{(att.fileSize / 1024).toFixed(1)} KB</p>
              </div>
            </a>
          ))}
        </div>
        {task.status !== "COMPLETED" && (
          <label className="btn btn-secondary w-full cursor-pointer">
            <input type="file" className="hidden" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={uploadFile} disabled={uploading} />
            {uploading ? "جاري الرفع..." : "📎 رفع صورة أو PDF كدليل إنجاز"}
          </label>
        )}
      </div>

      {/* Comments */}
      <div className="glass-card p-5">
        <h2 className="font-semibold text-white mb-4">التواصل مع مدير المشروع</h2>
        <div className="space-y-3 mb-4 max-h-80 overflow-y-auto">
          {task.comments.map((c: any) => {
            const isMe = c.author.role === "ENGINEER";
            return (
              <div key={c.id} className={`flex gap-2.5 ${isMe ? "flex-row-reverse" : ""}`}>
                <div className="w-7 h-7 rounded-lg bg-slate-700 flex items-center justify-center text-xs font-bold flex-shrink-0">
                  {(c.author.nameAr || c.author.name).charAt(0)}
                </div>
                <div className={`max-w-xs flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                  <div className={`px-3 py-2 rounded-xl text-sm ${isMe ? "bg-amber-500/15 border border-amber-500/20 text-amber-50 rounded-tl-none" : "bg-white/5 border border-white/10 text-slate-200 rounded-tr-none"}`}>
                    {c.body}
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{new Date(c.createdAt).toLocaleString("ar-IQ")}</p>
                </div>
              </div>
            );
          })}
          {task.comments.length === 0 && <p className="text-center text-slate-600 text-sm py-4">لا توجد رسائل</p>}
        </div>
        <div className="flex gap-2">
          <input className="input flex-1" placeholder="اكتب ملاحظة أو تقرير..." value={comment}
            onChange={(e) => setComment(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && submitComment()} />
          <button className="btn btn-primary px-4" onClick={submitComment} disabled={sendingComment || !comment.trim()}>
            إرسال
          </button>
        </div>
      </div>
    </div>
  );
}
