import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { X } from "lucide-react";

/** Small letter-spaced poster label with an underline bar. */
export function FlintKicker({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`flint-kicker ${className}`}>{children}</p>;
}

/** Giant condensed poster headline (Anton, uppercase). */
export function FlintTitle({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <h1 className={`flint-title ${className}`}>{children}</h1>;
}

/** Solid red poster field. */
export function PosterCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`flint-poster ${className}`}>{children}</section>;
}

/** Dark rounded card (the new surface primitive). */
export function FlintCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`flint-card ${className}`}>{children}</section>;
}

/** Small pill chip. */
export function Chip({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "red" | "gold" | "green" }) {
  return <span className={`flint-chip flint-chip-${tone}`}>{children}</span>;
}

/** Big red poster button. */
export function BigButton({
  children,
  onClick,
  disabled,
  variant = "red",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "red" | "dark" | "cream";
  className?: string;
}) {
  return (
    <Button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flint-big-button flint-big-button-${variant} ${className}`}
    >
      {children}
    </Button>
  );
}

/** Circular progress ring (session progress). Progress is 0..1. */
export function Ring({
  progress,
  size = 248,
  stroke = 10,
  children,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const clamped = Math.min(1, Math.max(0, progress));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="flint-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} className="flint-ring-track" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          className="flint-ring-fill"
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="flint-ring-center">{children}</div>
    </div>
  );
}

/** Bottom sheet built on the existing Drawer primitive. */
export function FlintSheet({
  open,
  onClose,
  title,
  children,
  fullscreen = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  fullscreen?: boolean;
}) {
  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose()} shouldScaleBackground={false}>
      <DrawerContent
        className={`flint-sheet ${fullscreen ? "flint-sheet-full" : ""}`}
      >
        <div className="flint-sheet-head">
          <DrawerTitle className="flint-sheet-title">{title}</DrawerTitle>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            aria-label="Close"
            className="flint-sheet-close"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        {children}
      </DrawerContent>
    </Drawer>
  );
}
