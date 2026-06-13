"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Role } from "@prisma/client";

export function NotificationBell() {
  const { data: session } = useSession();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);

  useEffect(() => {
    fetchNotifications();
    // Poll every 30s for new notifications
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  async function fetchNotifications() {
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const data = await res.json();
      setNotifications(data.slice(0, 5));
      setUnread(data.filter((n: any) => !n.isRead).length);
    } catch {}
  }

  async function markRead(id: string) {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [id] }),
    });
    fetchNotifications();
  }

  const notifHref = session?.user.role === "ENGINEER" ? "/engineer/notifications" : "/manager/notifications";

  return (
    <div className="relative">
      <button
        id="notification-bell"
        onClick={() => setOpen((o) => !o)}
        className="relative p-2 rounded-xl hover:bg-white/5 text-slate-400 hover:text-white transition-colors"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center animate-pulse-glow">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-12 z-50 w-[320px] glass-card border border-white/10 shadow-2xl animate-fade-in overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
              <h3 className="text-sm font-semibold text-white">الإشعارات</h3>
              {unread > 0 && (
                <span className="badge badge-overdue text-xs">{unread} جديد</span>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto custom-scrollbar">
              {notifications.length === 0 ? (
                <p className="text-center text-slate-500 text-sm py-8">لا توجد إشعارات</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => markRead(n.id)}
                    className={`flex items-start gap-3 p-3 border-b border-white/3 hover:bg-white/3 transition-colors cursor-pointer ${!n.isRead ? "bg-amber-500/3" : ""}`}
                  >
                    <div className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0" style={{ background: n.isRead ? "transparent" : "rgb(251 191 36)" }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-slate-300 leading-relaxed break-words whitespace-normal">{n.messageAr}</p>
                      <p className="text-xs text-slate-600 mt-1">{new Date(n.createdAt).toLocaleString("ar-IQ")}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="px-4 py-2.5 border-t border-white/5">
              <Link href={notifHref} onClick={() => setOpen(false)} className="text-xs text-amber-400 hover:text-amber-300 transition-colors">
                عرض كل الإشعارات ←
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
