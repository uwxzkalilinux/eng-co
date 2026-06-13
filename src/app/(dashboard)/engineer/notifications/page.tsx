"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const TYPE_LABELS: Record<string, string> = {
  TASK_ASSIGNED: "فقرة جديدة",
  TASK_UPDATED: "تحديث فقرة",
  DATE_MODIFIED: "تعديل موعد",
  COMMENT_ADDED: "تعليق جديد",
  STATUS_CHANGED: "تغيير الحالة",
  TASK_OVERDUE: "فقرة متأخرة",
};

const TYPE_ICON: Record<string, string> = {
  TASK_ASSIGNED: "📋",
  TASK_UPDATED: "✏️",
  DATE_MODIFIED: "📅",
  COMMENT_ADDED: "💬",
  STATUS_CHANGED: "🔄",
  TASK_OVERDUE: "⚠️",
};

const TYPE_COLOR: Record<string, string> = {
  TASK_ASSIGNED: "bg-blue-500/10 border-blue-500/20 text-blue-400",
  TASK_UPDATED: "bg-amber-500/10 border-amber-500/20 text-amber-400",
  DATE_MODIFIED: "bg-purple-500/10 border-purple-500/20 text-purple-400",
  COMMENT_ADDED: "bg-green-500/10 border-green-500/20 text-green-400",
  STATUS_CHANGED: "bg-slate-500/10 border-slate-500/20 text-slate-400",
  TASK_OVERDUE: "bg-red-500/10 border-red-500/20 text-red-400",
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
  }, []);

  async function fetchNotifications() {
    const res = await fetch("/api/notifications");
    if (res.ok) setNotifications(await res.json());
    setLoading(false);
  }

  async function markAllRead() {
    await fetch("/api/notifications", { method: "PATCH" });
    fetchNotifications();
  }

  async function markRead(id: string) {
    await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [id] }) });
    setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, isRead: true } : n));
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="animate-fade-in max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">الإشعارات</h1>
          {unreadCount > 0 && <p className="text-amber-400 text-sm mt-0.5">{unreadCount} إشعار جديد</p>}
        </div>
        {unreadCount > 0 && (
          <button className="btn btn-secondary text-sm" onClick={markAllRead}>
            ✓ تحديد الكل كمقروء
          </button>
        )}
      </div>

      {loading ? (
        <div className="text-center text-slate-500 py-20">جاري التحميل...</div>
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <div key={n.id}
              className={`glass-card p-4 flex items-start gap-3 transition-all ${!n.isRead ? "border-amber-500/20 bg-amber-500/3" : ""}`}
              onClick={() => !n.isRead && markRead(n.id)}>
              {/* Icon */}
              <div className={`w-9 h-9 rounded-xl border flex items-center justify-center text-base flex-shrink-0 ${TYPE_COLOR[n.type]}`}>
                {TYPE_ICON[n.type]}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-400">{TYPE_LABELS[n.type]}</span>
                  <span className="text-xs text-slate-600">{new Date(n.createdAt).toLocaleString("ar-IQ")}</span>
                </div>
                <p className="text-sm text-slate-200 mt-0.5">{n.messageAr}</p>
                {n.task && (
                  <Link href={`/engineer/tasks/${n.task.id}`} className="text-xs text-amber-400 hover:text-amber-300 mt-1 inline-block">
                    عرض الفقرة: {n.task.titleAr} ←
                  </Link>
                )}
              </div>

              {!n.isRead && (
                <div className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0 mt-2 animate-pulse-glow" />
              )}
            </div>
          ))}
          {notifications.length === 0 && (
            <div className="glass-card p-12 text-center">
              <p className="text-4xl mb-3">🔔</p>
              <p className="text-slate-500">لا توجد إشعارات بعد</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
