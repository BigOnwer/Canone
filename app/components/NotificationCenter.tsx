"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, CircleAlert, ClipboardCheck, Loader2, PackageCheck, X } from "lucide-react";

interface AppNotification {
  id: string;
  projectId: string | null;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

interface NotificationCenterProps {
  collapsed: boolean;
  onNavigate: (page: string, projectId?: string) => void;
}

const iconForType = (type: string) => {
  if (type.includes("QUOTE")) return PackageCheck;
  if (type.includes("TASK") || type.includes("APPROVAL") || type.includes("STAGE")) return ClipboardCheck;
  return CircleAlert;
};

const destinationFor = (notification: AppNotification) => {
  if (notification.projectId && !notification.type.includes("QUOTE")) {
    return { page: "projeto-detalhe", projectId: notification.projectId };
  }
  if (notification.type.includes("QUOTE")) return { page: "cotacoes" };
  return { page: "dashboard" };
};

const fetchNotifications = async (): Promise<AppNotification[]> => {
  const response = await fetch("/api/notifications", { cache: "no-store" });
  const data = await response.json() as AppNotification[] | { error?: string };
  if (!response.ok) throw new Error(Array.isArray(data) ? "Não foi possível carregar as notificações." : data.error);
  return data as AppNotification[];
};

export default function NotificationCenter({ collapsed, onNavigate }: NotificationCenterProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setNotifications(await fetchNotifications());
      setError("");
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : "Não foi possível carregar as notificações.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => void load());
    const interval = window.setInterval(() => void load(), 30_000);
    const refreshOnFocus = () => void load();
    window.addEventListener("focus", refreshOnFocus);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshOnFocus);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const markRead = async (id?: string) => {
    const previous = notifications;
    const readAt = new Date().toISOString();
    setNotifications((current) => current.map((notification) =>
      !id || notification.id === id ? { ...notification, readAt: notification.readAt ?? readAt } : notification,
    ));
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { id } : {}),
      });
      if (!response.ok) throw new Error("Não foi possível atualizar a notificação.");
    } catch {
      setNotifications(previous);
      setError("Não foi possível atualizar a notificação.");
    }
  };

  const openNotification = (notification: AppNotification) => {
    if (!notification.readAt) void markRead(notification.id);
    const destination = destinationFor(notification);
    onNavigate(destination.page, destination.projectId);
    setOpen(false);
  };

  const unreadCount = notifications.filter((notification) => !notification.readAt).length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-label={unreadCount ? `${unreadCount} notificações não lidas` : "Notificações"}
        className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all hover:bg-white/10 hover:text-white ${open ? "bg-white/10 text-white" : "text-white/55"} ${collapsed ? "justify-center" : ""}`}
      >
        <Bell size={17} />
        {!collapsed && <><span className="flex-1 text-left">Notificações</span>{unreadCount > 0 && <span className="min-w-5 rounded-full bg-[#FF4D00] px-1.5 py-0.5 text-center text-[10px] font-bold text-white">{unreadCount > 99 ? "99+" : unreadCount}</span>}</>}
        {collapsed && unreadCount > 0 && <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-[#FF4D00] ring-2 ring-[#0f0f0f]" />}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-20 z-50 max-h-[calc(100dvh-7rem)] overflow-hidden border border-black/15 bg-[#f5f3ef] text-[#0f0f0f] shadow-2xl lg:absolute lg:inset-x-auto lg:bottom-0 lg:left-[calc(100%+12px)] lg:top-auto lg:w-[min(390px,calc(100vw-90px))]">
          <div className="flex items-center justify-between border-b border-black/10 bg-white px-4 py-3.5">
            <div><p className="font-display text-sm font-bold">Notificações</p><p className="mt-0.5 text-[10px] text-black/45">Atualização automática a cada 30 segundos</p></div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && <button onClick={() => void markRead()} className="flex items-center gap-1 px-2 py-1.5 text-[10px] font-semibold text-[#d94100] hover:bg-[#FF4D00]/10" title="Marcar todas como lidas"><CheckCheck size={13} /> Ler todas</button>}
              <button onClick={() => setOpen(false)} className="p-1.5 text-black/35 hover:text-black" aria-label="Fechar notificações"><X size={15} /></button>
            </div>
          </div>

          <div className="max-h-[430px] overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center gap-2 p-8 text-xs text-black/45"><Loader2 size={15} className="animate-spin text-[#FF4D00]" /> Carregando…</div>
            ) : error && notifications.length === 0 ? (
              <div className="p-6 text-center"><p className="text-xs text-red-600">{error}</p><button onClick={() => void load()} className="mt-3 text-xs font-semibold text-[#d94100]">Tentar novamente</button></div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center"><Bell size={22} className="mx-auto text-black/20" /><p className="mt-3 text-sm font-semibold">Tudo em dia</p><p className="mt-1 text-xs text-black/45">Novas tarefas, cotações e decisões aparecerão aqui.</p></div>
            ) : notifications.map((notification) => {
              const Icon = iconForType(notification.type);
              return (
                <button key={notification.id} onClick={() => openNotification(notification)} className={`flex w-full gap-3 border-b border-black/8 p-4 text-left transition-colors last:border-0 hover:bg-[#FF4D00]/5 ${notification.readAt ? "bg-white/45" : "bg-white"}`}>
                  <div className={`mt-0.5 flex h-8 w-8 flex-none items-center justify-center ${notification.readAt ? "bg-black/5 text-black/35" : "bg-[#FF4D00]/10 text-[#FF4D00]"}`}><Icon size={15} /></div>
                  <div className="min-w-0 flex-1"><div className="flex items-start gap-2"><p className="flex-1 text-xs font-bold leading-5">{notification.title}</p>{!notification.readAt && <span className="mt-1.5 h-2 w-2 flex-none rounded-full bg-[#FF4D00]" />}</div><p className="mt-0.5 line-clamp-2 text-xs leading-5 text-black/50">{notification.body}</p><p className="mt-1.5 text-[10px] text-black/30">{new Date(notification.createdAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</p></div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
