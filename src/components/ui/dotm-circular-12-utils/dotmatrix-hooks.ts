import { useEffect, useState } from "react";

export function usePrefersReducedMotion(): boolean {
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    if (mq.addEventListener) {
      mq.addEventListener("change", update);
      return () => mq.removeEventListener("change", update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  return reducedMotion;
}

export function useDotMatrixPhases({
  animated,
  hoverAnimated,
  speed: _speed,
}: {
  animated: boolean;
  hoverAnimated: boolean;
  speed?: number;
}) {
  const [hovered, setHovered] = useState(false);

  const phase: "idle" | "active" | "hover" = hoverAnimated
    ? hovered
      ? "hover"
      : "idle"
    : animated
    ? "active"
    : "idle";

  return {
    phase,
    onMouseEnter: () => setHovered(true),
    onMouseLeave: () => setHovered(false),
  };
}

export function useSteppedCycle({
  active,
  cycleMsBase,
  steps,
  speed = 1,
}: {
  active: boolean;
  cycleMsBase: number;
  steps: number;
  speed?: number;
}): number {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!active || steps <= 0) {
      setStep(0);
      return;
    }

    const safeSpeed = speed > 0 ? speed : 1;
    const intervalMs = Math.max(16, Math.round(cycleMsBase / safeSpeed / steps));
    const timer = window.setInterval(() => {
      setStep((prev) => (prev + 1) % steps);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [active, cycleMsBase, steps, speed]);

  return step;
}
