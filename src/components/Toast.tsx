import React from "react";
import { CheckCircle2, Info, AlertCircle, X } from "lucide-react";

export interface ToastItem {
  id: string;
  message: string;
  tone?: "success" | "info" | "error";
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none no-print"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const tone = toast.tone ?? "success";
        const Icon =
          tone === "error" ? AlertCircle : tone === "info" ? Info : CheckCircle2;
        const iconColor =
          tone === "error"
            ? "text-red-600"
            : tone === "info"
              ? "text-[#2563EB]"
              : "text-emerald-600";

        const barColor =
          tone === "error"
            ? "bg-red-500"
            : tone === "info"
              ? "bg-[#2563EB]"
              : "bg-emerald-500";

        return (
          <div
            key={toast.id}
            role={tone === "error" ? "alert" : "status"}
            className="animate-toast-in pointer-events-auto relative overflow-hidden flex items-center gap-3 rounded-xl border border-[#DCE7F4] bg-white px-4 py-3 shadow-lg shadow-[#0A1628]/12"
          >
            <Icon className={`h-4.5 w-4.5 shrink-0 animate-pop-in ${iconColor}`} />
            <p className="flex-1 text-[13px] font-medium text-[#0A1628] leading-snug">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0A1628] transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <span
              aria-hidden="true"
              className={`animate-toast-progress absolute bottom-0 left-0 right-0 h-[2px] opacity-65 ${barColor}`}
            />
          </div>
        );
      })}
    </div>
  );
};
