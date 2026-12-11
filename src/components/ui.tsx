import React, { useEffect } from 'react';
import { X, Loader2 } from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Brand                                                               */
/* ------------------------------------------------------------------ */
export function Logo({ compact = false, size = 34 }: { compact?: boolean; size?: number }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className="relative grid place-items-center rounded-[11px] bg-[#101114] shadow-soft ring-1 ring-white/10 shrink-0"
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 64 64" width={size * 0.82} height={size * 0.82} aria-hidden>
          <path d="M18 46c0-16 10-26 26-26" stroke="#FF7A1A" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M46 46c0-10-6-16-16-16" stroke="#F7F5F2" strokeWidth="7" strokeLinecap="round" fill="none" />
          <circle cx="46" cy="20" r="4.5" fill="#FF9A3D" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-none">
          <div className="font-display text-[17px] font-bold tracking-[0.14em] text-fg">TRAFFICMIND AI</div>
          <div className="mt-1 text-[9.5px] uppercase tracking-[0.22em] text-muted">Predict traffic · Move smarter</div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Badges & small atoms                                               */
/* ------------------------------------------------------------------ */
export function Badge({
  children,
  tone = 'neutral',
  className = '',
  dot = false,
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'accent' | 'ok' | 'warn' | 'danger' | 'info' | 'violet';
  className?: string;
  dot?: boolean;
}) {
  const tones: Record<string, string> = {
    neutral: 'bg-elevated text-muted border-line',
    accent: 'bg-accentSoft text-accent border-accent/30',
    ok: 'bg-ok/10 text-ok border-ok/25',
    warn: 'bg-warn/10 text-warn border-warn/25',
    danger: 'bg-danger/10 text-danger border-danger/25',
    info: 'bg-info/10 text-info border-info/25',
    violet: 'bg-[#B48CFF]/10 text-[#B48CFF] border-[#B48CFF]/25',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-[3px] text-[10.5px] font-semibold leading-none ${tones[tone]} ${className}`}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function DataNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 text-[10.5px] leading-relaxed text-muted">
      <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-accent/70" />
      <span>{children}</span>
    </p>
  );
}

export function SectionTitle({
  children,
  action,
  icon,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
        {icon}
        {children}
      </h3>
      {action}
    </div>
  );
}

export function BarMeter({ value, color, className = '' }: { value: number; color: string; className?: string }) {
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-line ${className}`}>
      <div
        className="h-full rounded-full transition-all duration-700"
        style={{ width: `${Math.round(Math.min(1, Math.max(0.02, value)) * 100)}%`, background: color }}
      />
    </div>
  );
}

export function StatCard({
  label,
  value,
  unit,
  hint,
  tone = 'neutral',
  icon,
}: {
  label: string;
  value: React.ReactNode;
  unit?: string;
  hint?: React.ReactNode;
  tone?: 'neutral' | 'accent' | 'ok' | 'warn' | 'danger' | 'info';
  icon?: React.ReactNode;
}) {
  const tones: Record<string, string> = {
    neutral: 'text-fg',
    accent: 'text-accent',
    ok: 'text-ok',
    warn: 'text-warn',
    danger: 'text-danger',
    info: 'text-info',
  };
  return (
    <div className="panel-flat p-3.5">
      <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted">
        <span>{label}</span>
        {icon && <span className="text-muted/80">{icon}</span>}
      </div>
      <div className={`mt-2 flex items-baseline gap-1 font-display text-[26px] font-semibold leading-none ${tones[tone]}`}>
        {value}
        {unit && <span className="text-[11px] font-medium text-muted">{unit}</span>}
      </div>
      {hint && <div className="mt-2 text-[11px] leading-snug text-muted">{hint}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Controls                                                            */
/* ------------------------------------------------------------------ */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  className = '',
}: {
  options: { value: T; label: React.ReactNode; title?: string }[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  className?: string;
}) {
  return (
    <div className={`flex rounded-xl border border-line bg-bg/60 p-0.5 ${className}`}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          title={opt.title}
          onClick={() => onChange(opt.value)}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-[9px] font-semibold transition-colors ${
            size === 'sm' ? 'px-2 py-1.5 text-[10.5px]' : 'px-2.5 py-2 text-[11.5px]'
          } ${
            value === opt.value
              ? 'bg-elevated text-fg shadow-soft ring-1 ring-line'
              : 'text-muted hover:text-fg'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: React.ReactNode;
  description?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-xl border border-line bg-elevated/50 px-3.5 py-3 text-left transition hover:border-line/80"
    >
      <span>
        <span className="block text-[12.5px] font-semibold text-fg">{label}</span>
        {description && <span className="mt-0.5 block text-[11px] leading-snug text-muted">{description}</span>}
      </span>
      <span
        className={`relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors ${
          checked ? 'bg-accent' : 'bg-line'
        }`}
      >
        <span
          className={`absolute top-[3px] h-4 w-4 rounded-full bg-white shadow transition-all ${
            checked ? 'left-[19px]' : 'left-[3px]'
          }`}
        />
      </span>
    </button>
  );
}

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const hue = (name.split('').reduce((s, c) => s + c.charCodeAt(0), 0) * 37) % 360;
  return (
    <div
      className="grid shrink-0 place-items-center rounded-full font-display font-bold text-white shadow-soft"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        background: `linear-gradient(135deg, hsl(${hue} 62% 42%), hsl(${(hue + 40) % 360} 70% 32%))`,
      }}
    >
      {initials || '·'}
    </div>
  );
}

export function Spinner({ size = 16, className = '' }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} />;
}

/* ------------------------------------------------------------------ */
/* Charts                                                              */
/* ------------------------------------------------------------------ */
export function AreaTrend({
  data,
  height = 120,
  color = 'var(--accent)',
  labelEvery = 4,
  valueSuffix = '',
}: {
  data: { label: string; value: number }[];
  height?: number;
  color?: string;
  labelEvery?: number;
  valueSuffix?: string;
}) {
  const width = 520;
  const pad = 16;
  const max = Math.max(1, ...data.map((d) => d.value));
  const points = data.map((d, i) => {
    const x = pad + (i / Math.max(1, data.length - 1)) * (width - pad * 2);
    const y = height - pad - (d.value / max) * (height - pad * 2);
    return [x, y] as const;
  });
  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${line} L${points[points.length - 1][0]},${height - pad} L${points[0][0]},${height - pad} Z`;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Traffic trend chart">
      <defs>
        <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((f) => (
        <line
          key={f}
          x1={pad}
          x2={width - pad}
          y1={height - pad - f * (height - pad * 2)}
          y2={height - pad - f * (height - pad * 2)}
          stroke="var(--line)"
          strokeDasharray="3 5"
          strokeWidth="1"
        />
      ))}
      <path d={area} fill="url(#trendFill)" />
      <path d={line} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      {points.map(([x, y], i) =>
        i % labelEvery === 0 ? (
          <g key={i}>
            <text x={x} y={height - 4} textAnchor="middle" fontSize="9" fill="var(--muted)">
              {data[i].label}
            </text>
            <text x={x} y={y - 7} textAnchor="middle" fontSize="9" fill="var(--muted)" opacity="0.9">
              {data[i].value}
              {valueSuffix}
            </text>
          </g>
        ) : null,
      )}
    </svg>
  );
}

export function Gauge({
  value,
  label,
  sub,
  color = 'var(--accent)',
  size = 128,
}: {
  value: number;
  label: React.ReactNode;
  sub?: React.ReactNode;
  color?: string;
  size?: number;
}) {
  const r = 46;
  const c = 2 * Math.PI * r;
  const pct = Math.min(1, Math.max(0, value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
        <circle cx="55" cy="55" r={r} fill="none" stroke="var(--line)" strokeWidth="8" />
        <circle
          cx="55"
          cy="55"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <div className="font-display text-[27px] font-semibold leading-none text-fg">{label}</div>
        {sub && <div className="mt-1 text-[9.5px] uppercase tracking-[0.1em] text-muted">{sub}</div>}
      </div>
    </div>
  );
}

export function MiniBars({
  items,
}: {
  items: { label: string; value: number; color?: string; suffix?: string }[];
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="space-y-2.5">
      {items.map((item) => (
        <div key={item.label}>
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="text-muted">{item.label}</span>
            <span className="font-semibold text-fg">
              {item.value}
              {item.suffix}
            </span>
          </div>
          <BarMeter value={item.value / max} color={item.color ?? 'var(--accent)'} />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  detail,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  detail?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line px-5 py-9 text-center">
      {icon && <div className="text-muted">{icon}</div>}
      <div className="text-[13px] font-semibold text-fg">{title}</div>
      {detail && <div className="max-w-[260px] text-[11.5px] leading-relaxed text-muted">{detail}</div>}
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div
        className={`glass relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[22px] sm:rounded-[22px] animate-fade-up ${
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-display text-[17px] font-semibold text-fg">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[11.5px] leading-snug text-muted">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line text-muted transition hover:text-fg"
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-line px-5 py-3.5 safe-bottom">{footer}</div>}
      </div>
    </div>
  );
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  icon,
  className = '',
  disabled,
  type = 'button',
  title,
}: {
  children?: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  type?: 'button' | 'submit';
  title?: string;
}) {
  const variants: Record<string, string> = {
    primary: 'bg-accent text-[#101114] hover:brightness-105 shadow-[0_6px_20px_-8px_var(--accent)]',
    secondary: 'bg-elevated text-fg border border-line hover:border-muted/40',
    ghost: 'text-muted hover:text-fg hover:bg-elevated',
    soft: 'bg-accentSoft text-accent border border-accent/20 hover:bg-accent/20',
    danger: 'bg-danger/10 text-danger border border-danger/25 hover:bg-danger/20',
  };
  const sizes: Record<string, string> = {
    sm: 'h-8 px-3 text-[11px] gap-1.5 rounded-lg',
    md: 'h-10 px-4 text-[12px] gap-2 rounded-xl',
    lg: 'h-12 px-5 text-[13.5px] gap-2 rounded-xl',
  };
  return (
    <button
      type={type}
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center font-semibold transition active:scale-[0.985] disabled:pointer-events-none disabled:opacity-45 ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {icon}
      {children}
    </button>
  );
}
