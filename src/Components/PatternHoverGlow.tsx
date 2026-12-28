import { useEffect, useRef } from "react";
import type { ThemeStyleId } from "../data/ThemeStyle";

type PatternHoverGlowProps = {
  themeStyle: ThemeStyleId;
};

type TrailPoint = {
  x: number;
  y: number;
  createdAt: number;
};

const TRAIL_LIFETIME_MS = 680;
const INTERPOLATION_STEP_PX = 14;
const MIN_POINT_SPACING_PX = 10;
const MAX_INTERPOLATION_DIST_PX = 280;
const TRAIL_RADIUS_PX = 112;
const CURSOR_RADIUS_PX = 128;

/**
 * Illuminates the active theme's background pattern along the cursor trail across the full page.
 */
const PatternHoverGlow = ({ themeStyle }: PatternHoverGlowProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const accentColorRef = useRef("#8cf3c6");

  useEffect(() => {
    const shellEl =
      containerRef.current?.closest(".portfolio-shell") ??
      document.querySelector(".portfolio-shell");
    if (!shellEl) return;

    const accent = window.getComputedStyle(shellEl).getPropertyValue("--accent").trim();
    if (accent) {
      accentColorRef.current = accent;
    }
  }, [themeStyle]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(pointer: fine)");
    if (reducedMotion.matches || !finePointer.matches) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const trail: TrailPoint[] = [];
    let pointerPos: { x: number; y: number } | null = null;
    let lastStampPos: { x: number; y: number } | null = null;
    let isPointerActive = false;
    let rafId = 0;

    const resizeCanvas = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    };

    const drawRadialStamp = (x: number, y: number, radius: number, peakAlpha: number) => {
      if (peakAlpha <= 0.004) return;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, `rgba(255, 255, 255, ${peakAlpha})`);
      gradient.addColorStop(0.42, `rgba(255, 255, 255, ${peakAlpha * 0.42})`);
      gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    const renderFrame = (now: number) => {
      rafId = 0;

      while (trail.length > 0 && now - trail[0].createdAt >= TRAIL_LIFETIME_MS) {
        trail.shift();
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (trail.length === 0 && !isPointerActive) {
        return;
      }

      ctx.save();

      for (let i = 0; i < trail.length; i += 1) {
        const pt = trail[i];
        const progress = (now - pt.createdAt) / TRAIL_LIFETIME_MS;
        const fade = (1 - progress) * (1 - progress);
        const radius = TRAIL_RADIUS_PX * (0.78 + 0.22 * (1 - progress));
        drawRadialStamp(pt.x, pt.y, radius, 0.26 * fade);
      }

      if (isPointerActive && pointerPos) {
        drawRadialStamp(pointerPos.x, pointerPos.y, CURSOR_RADIUS_PX, 0.72);
      }

      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = accentColorRef.current;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.restore();

      if (trail.length > 0 || isPointerActive) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const ensureLoop = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;

      const x = event.clientX;
      const y = event.clientY;
      const now = performance.now();

      isPointerActive = true;
      pointerPos = { x, y };

      if (!lastStampPos) {
        trail.push({ x, y, createdAt: now });
        lastStampPos = { x, y };
      } else {
        const dx = x - lastStampPos.x;
        const dy = y - lastStampPos.y;
        const dist = Math.hypot(dx, dy);

        if (dist >= MIN_POINT_SPACING_PX) {
          if (dist <= MAX_INTERPOLATION_DIST_PX) {
            const steps = Math.max(1, Math.floor(dist / INTERPOLATION_STEP_PX));
            for (let step = 1; step <= steps; step += 1) {
              const t = step / steps;
              trail.push({
                x: lastStampPos.x + dx * t,
                y: lastStampPos.y + dy * t,
                createdAt: now,
              });
            }
          } else {
            trail.push({ x, y, createdAt: now });
          }
          lastStampPos = { x, y };
        }
      }

      if (trail.length > 160) {
        trail.splice(0, trail.length - 160);
      }

      ensureLoop();
    };

    const handlePointerLeave = () => {
      isPointerActive = false;
      lastStampPos = null;
      if (trail.length > 0) {
        ensureLoop();
      }
    };

    const handleResize = () => {
      resizeCanvas();
      if (trail.length > 0 || isPointerActive) {
        ensureLoop();
      }
    };

    resizeCanvas();
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("pointerleave", handlePointerLeave);
    window.addEventListener("blur", handlePointerLeave);
    window.addEventListener("resize", handleResize, { passive: true });

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("blur", handlePointerLeave);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <div ref={containerRef} className="pattern-hover-glow" aria-hidden="true">
      <canvas ref={canvasRef} className="pattern-hover-glow-canvas" />
    </div>
  );
};

export default PatternHoverGlow;
