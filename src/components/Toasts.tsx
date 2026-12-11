import { CheckCircle2, Info, TriangleAlert, XCircle, X } from 'lucide-react';
import { useApp } from '../state/AppProvider';

export default function Toasts() {
  const { toasts, dismissToast } = useApp();
  const icons = {
    ok: <CheckCircle2 size={15} className="text-ok" />,
    info: <Info size={15} className="text-info" />,
    warn: <TriangleAlert size={15} className="text-warn" />,
    danger: <XCircle size={15} className="text-danger" />,
  };
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[74px] z-[90] flex flex-col items-center gap-2 md:inset-x-auto md:bottom-6 md:right-6 md:items-end">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="glass pointer-events-auto flex w-full max-w-[360px] items-start gap-2.5 rounded-xl px-3.5 py-2.5 shadow-float animate-fade-up"
          role="status"
        >
          <span className="mt-0.5 shrink-0">{icons[toast.kind]}</span>
          <div className="min-w-0 flex-1">
            <div className="text-[11.5px] font-semibold text-fg">{toast.title}</div>
            {toast.detail && <div className="mt-0.5 text-[10px] leading-snug text-muted">{toast.detail}</div>}
          </div>
          <button onClick={() => dismissToast(toast.id)} className="text-muted hover:text-fg" aria-label="Dismiss">
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}
