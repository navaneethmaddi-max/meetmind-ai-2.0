import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import type { AppToast } from "../types.ts";

interface ToastBarProps {
  toasts: AppToast[];
  onDismiss: (id: string) => void;
}

export function ToastBar({ toasts, onDismiss }: ToastBarProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)]"
    >
      {toasts.map((toast) => {
        const isSuccess = toast.type === "success";
        const isError = toast.type === "error";

        const containerClasses = isSuccess
          ? "bg-white border-[#BBF7D0] text-[#14532D]"
          : isError
            ? "bg-white border-[#FECACA] text-[#7F1D1D]"
            : "bg-white border-[#D9D0F4] text-[#1E1B2E]";

        return (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start gap-3 rounded-xl border px-4 py-3 shadow-sm ${containerClasses}`}
          >
            {isSuccess ? (
              <CheckCircle2 className="h-4.5 w-4.5 mt-0.5 shrink-0 text-[#16A34A]" />
            ) : isError ? (
              <AlertCircle className="h-4.5 w-4.5 mt-0.5 shrink-0 text-[#DC2626]" />
            ) : (
              <Info className="h-4.5 w-4.5 mt-0.5 shrink-0 text-[#6344E6]" />
            )}
            <p className="text-[13.5px] leading-snug flex-1">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded-md p-0.5 text-[#6E6787] hover:text-[#1E1B2E] transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
