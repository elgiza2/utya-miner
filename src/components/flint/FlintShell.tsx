import { useEffect, useRef, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { useReferrals } from "@/hooks/use-referrals";

/**
 * FLINT shell — the new app frame. Replaces AppScreen/UserHeader entirely:
 * no top bar, no 6-icon dock, phone-first single column. Keeps the two
 * behaviours AppScreen owned (referral data warm-up, scroll-to-top and the
 * short enter animation) under new class names.
 */
export function FlintShell({ children }: { children: ReactNode }) {
  useReferrals();
  const screen = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useEffect(() => {
    content.current?.closest("main")?.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pageAnim = content.current?.animate(
      [
        { opacity: 0, transform: "translateY(10px) scale(0.992)" },
        { opacity: 1, transform: "translateY(0) scale(1)" },
      ],
      { duration: 180, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" },
    );
    const animations = Array.from(screen.current?.querySelectorAll("[data-flint-enter]") ?? []).map(
      (element, index) =>
        element.animate(
          [
            { opacity: 0, transform: "translateY(12px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          { duration: 220, delay: Math.min(index, 4) * 20, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" },
        ),
    );
    return () => {
      pageAnim?.cancel();
      animations.forEach((animation) => animation.cancel());
    };
  }, [location.pathname]);

  return (
    <div ref={screen} className="flint-app">
      <main className="flint-main">
        <div ref={content} className="relative z-10">
          {children}
        </div>
      </main>
    </div>
  );
}
