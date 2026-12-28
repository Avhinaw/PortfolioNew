import { useEffect, useState } from "react";
import { MdApps, MdClose, MdMusicNote, MdMusicOff } from "react-icons/md";
import spiderLogo from "../assets/spider_man_logo.png";
import spiderHeroPop from "../assets/spider_man_left.png";
import beatboxingCatGif from "../assets/gifs/beatboxing-cat-cat.gif";
import { getThemeStyleLabel, type ThemeStyleId } from "../data/ThemeStyle";
import {
  getSmoothScrollY,
  isSmoothScrollActive,
  subscribeSmoothScroll,
} from "../services/smoothScroll";

type FloatingHeaderProps = {
  themeStyle: ThemeStyleId;
  isThemeAnimating: boolean;
  onThemeStyleChange: () => void;
  isAppWheelOpen: boolean;
  onToggleAppWheel: () => void;
  isMusicPlaying: boolean;
  onToggleMusic: () => void;
  isReady: boolean;
};

const DOCK_SCROLL_Y = 72;
const UNDOCK_SCROLL_Y = 48;

const FloatingHeader = ({
  themeStyle,
  isThemeAnimating,
  onThemeStyleChange,
  isAppWheelOpen,
  onToggleAppWheel,
  isMusicPlaying,
  onToggleMusic,
  isReady,
}: FloatingHeaderProps) => {
  const activeStyleLabel = getThemeStyleLabel(themeStyle);
  const [isDocked, setIsDocked] = useState(() => {
    if (typeof window === "undefined") return false;
    return getSmoothScrollY() > DOCK_SCROLL_Y;
  });

  useEffect(() => {
    let rafId = 0;

    const updateDockState = (scrollY: number) => {
      setIsDocked((prev) => {
        if (!prev && scrollY > DOCK_SCROLL_Y) return true;
        if (prev && scrollY < UNDOCK_SCROLL_Y) return false;
        return prev;
      });
    };

    const onNativeScroll = () => {
      if (isSmoothScrollActive()) return;
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          updateDockState(window.scrollY);
        });
      }
    };

    updateDockState(getSmoothScrollY());
    const unsubscribeSmooth = subscribeSmoothScroll((lenis) => {
      updateDockState(lenis.scroll);
    });
    window.addEventListener("scroll", onNativeScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      unsubscribeSmooth();
      window.removeEventListener("scroll", onNativeScroll);
    };
  }, []);

  return (
    <div
      className={`floating-header-layer ${isDocked ? "is-docked" : ""} ${isReady ? "is-ready" : ""}`}
      aria-label="Quick controls header"
    >
      <div className="floating-glass-dock" aria-hidden="true">
        <span className="floating-glass-sheen" />
        <span className="floating-glass-divider floating-glass-divider--1" />
        <span className="floating-glass-divider floating-glass-divider--2" />
      </div>

      <div className="floating-track floating-track--left">
        <div className="floating-slot-y floating-slot-y--left">
          <button
            type="button"
            onClick={onThemeStyleChange}
            className={`shery-magnet theme-style-trigger theme-style-icon ${isThemeAnimating ? "is-animating" : ""}`}
            aria-label={`Current style: ${activeStyleLabel}. Click to switch visual style.`}
            title={`Style: ${activeStyleLabel} — click to switch`}
          >
            <img
              src={spiderLogo}
              alt=""
              aria-hidden="true"
              className="theme-style-spider-icon"
            />
            <img
              src={spiderHeroPop}
              alt=""
              aria-hidden="true"
              className="theme-style-avatar"
            />
          </button>
        </div>
      </div>

      <div className="floating-track floating-track--center">
        <div className="floating-slot-y floating-slot-y--center">
          <button
            type="button"
            className={`app-wheel-toggle ${isAppWheelOpen ? "is-open" : ""}`}
            onClick={onToggleAppWheel}
            aria-expanded={isAppWheelOpen}
            aria-label={isAppWheelOpen ? "Close mini-app wheel" : "Open mini-app wheel"}
            title="Open mini-app wheel"
          >
            {isAppWheelOpen ? <MdClose aria-hidden="true" /> : <MdApps aria-hidden="true" />}
          </button>
        </div>
      </div>

      <button
        type="button"
        className={`music-side-toggle ${isMusicPlaying ? "is-playing" : ""}`}
        onClick={onToggleMusic}
        aria-label={isMusicPlaying ? "Pause background music" : "Play background music"}
        title={isMusicPlaying ? "Pause music" : "Play music"}
      >
        {isMusicPlaying ? <MdMusicOff aria-hidden="true" /> : <MdMusicNote aria-hidden="true" />}
      </button>

      {isMusicPlaying && (
        <div className={`music-cat-sticker ${isDocked ? "is-docked" : ""}`} aria-hidden="true">
          <img src={beatboxingCatGif} alt="" />
          <span>SPITTING BARS</span>
        </div>
      )}
    </div>
  );
};

export default FloatingHeader;
