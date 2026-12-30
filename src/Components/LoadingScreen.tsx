import { useEffect, useRef, useState } from "react";
import catFlowersGif from "../assets/gifs/cat-flowers-cat-flower.gif";

type LoadingScreenProps = {
  onComplete: () => void;
};

const LoadingScreen = ({ onComplete }: LoadingScreenProps) => {
  const [progress, setProgress] = useState(0);
  const [isExiting, setIsExiting] = useState(false);
  const completedRef = useRef(false);

  useEffect(() => {
    const finish = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      onComplete();
    };

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      setProgress(100);
      const timer = window.setTimeout(finish, 320);
      return () => window.clearTimeout(timer);
    }

    const duration = 860;
    const start = performance.now();
    let rafId = 0;
    let exitTimer = 0;
    let doneTimer = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Cubic-out progression with a brief micro-step feel
      const eased = 1 - Math.pow(1 - t, 3);
      const nextValue = Math.round(eased * 100);
      setProgress(nextValue);

      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        exitTimer = window.setTimeout(() => {
          setIsExiting(true);
          doneTimer = window.setTimeout(finish, 440);
        }, 90);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (exitTimer) window.clearTimeout(exitTimer);
      if (doneTimer) window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const statusText =
    progress < 38
      ? "LOADING ASSETS"
      : progress < 78
        ? "MOUNTING 3D STAGE"
        : progress < 100
          ? "FINALIZING INTERFACE"
          : "READY";

  return (
    <div
      className={`loading-screen ${isExiting ? "is-exiting" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={`Loading portfolio ${progress}%`}
    >
      <div className="loading-screen-topbar">
        <span>ABHINAV TIWARI</span>
        <span>PORTFOLIO // REMOTE</span>
      </div>

      <div className="loading-screen-center">
        <div className="loading-screen-eyebrow">
          <span>CODE × UI × OPS × AI</span>
          <img
            src={catFlowersGif}
            alt=""
            aria-hidden="true"
            className="loading-screen-cat"
          />
        </div>
        <div className="loading-screen-headline" aria-hidden="true">
          <span className="loading-line-mask">
            <span style={{ "--ld": "0ms" } as React.CSSProperties}>CODER THAT</span>
          </span>
          <span className="loading-line-mask">
            <span style={{ "--ld": "70ms" } as React.CSSProperties}>
              DESIGNS <em>&amp;</em>
            </span>
          </span>
          <span className="loading-line-mask">
            <span style={{ "--ld": "140ms" } as React.CSSProperties}>SHIPS.</span>
          </span>
        </div>
      </div>

      <div className="loading-screen-bottombar">
        <div className="loading-screen-meter-wrap">
          <span className="loading-screen-status">{statusText}</span>
          <div className="loading-screen-track" aria-hidden="true">
            <div
              className="loading-screen-fill"
              style={{ transform: `scaleX(${progress / 100})` }}
            />
          </div>
        </div>
        <div className="loading-screen-counter" aria-hidden="true">
          {String(progress).padStart(2, "0")}
        </div>
      </div>
    </div>
  );
};

export default LoadingScreen;
