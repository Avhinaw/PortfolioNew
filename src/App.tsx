import { useEffect, useRef, useState } from "react";
import {
  MdChecklist,
  MdSportsEsports,
  MdRadar,
  MdContactMail,
  MdAccessTime,
  MdAutoAwesome,
} from "react-icons/md";
import Intro from "./Components/Intro";
import FloatingHeader from "./Components/FloatingHeader";
import LoadingScreen from "./Components/LoadingScreen";
import FeatureActionModal from "./Components/FeatureActionModal";
import TodoModal from "./Components/TodoModal";
import GameModal from "./Components/GameModal";
import MiniAppModal, { type MiniAppId } from "./Components/MiniAppModal";
import AiAssistantModal from "./Components/AiAssistantModal";
import sampleMusic from "./assets/never-gonna-meow-you-up.mp3";
import happySpinCatGif from "./assets/gifs/хаппи-happy-cat.gif";
import loveCatGif from "./assets/gifs/elgatitolover-elgatitoloves.gif";
import whiskersCatGif from "./assets/gifs/whiskers-mr-whiskers.gif";
import {
  defaultThemeStyle,
  getRandomThemeStyle,
  getThemeStyleLabel,
  type ThemeStyleId,
} from "./data/ThemeStyle";
import type { FeatureSuggestionId } from "./data/FeatureSuggestion";
import ProjectsShowcase from "./Components/ProjectsShowcase";
import SpideyTracker from "./Components/SpideyTracker";
import { skillMapNodes } from "./data/SkillMap";
import spiderWheelAvatar from "./assets/spider-wheel-avatar.png";
import VideoCallWidget from "./Components/VideoCallWidget";
import LiveChatModal from "./Components/LiveChatModal";
import AdminMeetPage from "./Components/AdminMeetPage";
import SheryFX from "./Components/SheryFX";
import MicroInteractionsFX from "./Components/MicroInteractionsFX";
import PatternHoverGlow from "./Components/PatternHoverGlow";
import { getAvailability } from "./services/videoCallApi";
import {
  getSmoothScrollY,
  isSmoothScrollActive,
  resizeLocomotiveScroll,
  setSmoothScrollPaused,
  subscribeSmoothScroll,
  initLocomotiveScroll,
} from "./services/smoothScroll";
import WorkflowShowcase from "./Components/WorkflowShowcase";

const availabilityToastKey = "portfolio-availability-toast-shown";

const PortfolioApp = () => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const musicInteractedRef = useRef(false);
  const cleanupMusicAutoplayRef = useRef<(() => void) | null>(null);
  const availabilityToastTimeoutRef = useRef<number | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [availabilityToast, setAvailabilityToast] = useState<string | null>(null);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [isTodoOpen, setIsTodoOpen] = useState(false);
  const [isGameOpen, setIsGameOpen] = useState(false);
  const [activeMiniApp, setActiveMiniApp] = useState<MiniAppId | null>(null);
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [isLiveChatOpen, setIsLiveChatOpen] = useState(false);
  const [liveChatBadge, setLiveChatBadge] = useState<{ active: boolean; unread: number }>({ active: false, unread: 0 });
  const [isAppWheelOpen, setIsAppWheelOpen] = useState(false);
  const [activeFeature, setActiveFeature] = useState<FeatureSuggestionId | null>(null);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [activeSkillId, setActiveSkillId] = useState(skillMapNodes[0].id);
  const [trackedSkillIds, setTrackedSkillIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem("spidey-tracked-skills");
      const parsed = saved ? (JSON.parse(saved) as string[]) : [];
      return parsed.length ? parsed.filter((id) => skillMapNodes.some((node) => node.id === id)) : [skillMapNodes[0].id];
    } catch {
      return [skillMapNodes[0].id];
    }
  });
  const [themeStyle, setThemeStyle] = useState<ThemeStyleId>(() => {
    const savedStyle = window.localStorage.getItem("portfolio-theme-style");
    if (savedStyle === "liquid") return "liquidism";
    return (savedStyle as ThemeStyleId | null) ?? defaultThemeStyle;
  });
  const [isThemeAnimating, setIsThemeAnimating] = useState(false);
  const [themeToast, setThemeToast] = useState<string | null>(null);
  const themeAnimationTimeoutRef = useRef<number | undefined>(undefined);
  const themeToastTimeoutRef = useRef<number | undefined>(undefined);
  const scrollProgressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.localStorage.setItem("portfolio-theme-style", themeStyle);
  }, [themeStyle]);

  useEffect(() => {
    window.localStorage.setItem("spidey-tracked-skills", JSON.stringify(trackedSkillIds));
  }, [trackedSkillIds]);

  useEffect(() => {
    const audio = audioRef.current;
    const audioContext = audioContextRef.current;

    return () => {
      if (availabilityToastTimeoutRef.current) {
        window.clearTimeout(availabilityToastTimeoutRef.current);
      }
      audio?.pause();
      void audioContext?.close();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const detachListeners = () => {
      window.removeEventListener("pointerdown", handleFirstInteraction);
      window.removeEventListener("keydown", handleFirstInteraction);
      cleanupMusicAutoplayRef.current = null;
    };

    const tryStartMusic = async () => {
      const audio = audioRef.current;
      if (!audio || musicInteractedRef.current || cancelled) return;

      try {
        await audio.play();
        if (cancelled) return;
        musicInteractedRef.current = true;
        setIsMusicPlaying(true);
        detachListeners();
      } catch {
        // Browser blocked unmuted autoplay; keep waiting for a valid user gesture.
      }
    };

    function handleFirstInteraction(event: Event) {
      if (musicInteractedRef.current) {
        detachListeners();
        return;
      }
      if (
        event.type === "pointerdown" &&
        (event.target as Element | null)?.closest(".music-side-toggle")
      ) {
        return;
      }
      void tryStartMusic();
    }

    cleanupMusicAutoplayRef.current = detachListeners;
    window.addEventListener("pointerdown", handleFirstInteraction, { passive: true });
    window.addEventListener("keydown", handleFirstInteraction, { passive: true });

    return () => {
      cancelled = true;
      detachListeners();
    };
  }, []);

  useEffect(() => {
    if (isLoading || musicInteractedRef.current) return;
    const audio = audioRef.current;
    if (!audio) return;

    void audio.play().then(
      () => {
        musicInteractedRef.current = true;
        setIsMusicPlaying(true);
        cleanupMusicAutoplayRef.current?.();
      },
      () => {
        // Autoplay blocked; first-interaction listener will start music on click/key.
      },
    );
  }, [isLoading]);

  useEffect(() => {
    let cancelled = false;
    const showToast = window.sessionStorage.getItem(availabilityToastKey) !== "1";

    void getAvailability()
      .then(({ available, busy }) => {
        if (cancelled || !showToast) return;
        window.sessionStorage.setItem(availabilityToastKey, "1");
        setAvailabilityToast(
          available
            ? busy
              ? "Abhinav is currently on another call."
              : "Abhinav is available for a quick conversation."
            : "Abhinav is currently unavailable.",
        );
        availabilityToastTimeoutRef.current = window.setTimeout(() => setAvailabilityToast(null), 5200);
      })
      .catch(() => {
        if (cancelled || !showToast) return;
        window.sessionStorage.setItem(availabilityToastKey, "1");
        setAvailabilityToast("We’re checking Abhinav’s availability right now.");
        availabilityToastTimeoutRef.current = window.setTimeout(() => setAvailabilityToast(null), 5200);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (themeAnimationTimeoutRef.current) {
        window.clearTimeout(themeAnimationTimeoutRef.current);
      }
      if (themeToastTimeoutRef.current) {
        window.clearTimeout(themeToastTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const isModalOpen =
      isLoading ||
      isTodoOpen ||
      isGameOpen ||
      Boolean(activeMiniApp) ||
      isAiOpen ||
      isLiveChatOpen ||
      isAppWheelOpen ||
      Boolean(activeFeature);

    const syncPaused = () => {
      const workflowDialogOpen = document.body.classList.contains("workflow-dialog-open");
      const videoCallOpen = document.body.classList.contains("video-call-modal-open");
      setSmoothScrollPaused(isModalOpen || workflowDialogOpen || videoCallOpen);
    };

    syncPaused();
    const observer = new MutationObserver(syncPaused);
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    return () => {
      observer.disconnect();
      setSmoothScrollPaused(false);
    };
  }, [
    isLoading,
    isTodoOpen,
    isGameOpen,
    activeMiniApp,
    isAiOpen,
    isLiveChatOpen,
    isAppWheelOpen,
    activeFeature,
  ]);

  useEffect(() => {
    const progressEl = scrollProgressRef.current;
    if (!progressEl) return;

    let rafId = 0;
    let docHeight = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const applyProgress = (scrollTop: number) => {
      const ratio = docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;
      progressEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };

    const measureDocHeight = () => {
      docHeight = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      applyProgress(getSmoothScrollY());
    };

    const onNativeScroll = () => {
      if (isSmoothScrollActive()) return;
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          applyProgress(window.scrollY);
        });
      }
    };

    measureDocHeight();
    const unsubscribeSmooth = subscribeSmoothScroll((lenis) => {
      applyProgress(lenis.scroll);
    });
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(measureDocHeight)
        : null;
    resizeObserver?.observe(document.documentElement);

    window.addEventListener("scroll", onNativeScroll, { passive: true });
    window.addEventListener("resize", measureDocHeight, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      unsubscribeSmooth();
      resizeObserver?.disconnect();
      window.removeEventListener("scroll", onNativeScroll);
      window.removeEventListener("resize", measureDocHeight);
    };
  }, []);

  useEffect(() => {
    const targets = Array.from(document.querySelectorAll<HTMLElement>(".reveal-section"));
    if (!targets.length) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches || typeof IntersectionObserver === "undefined") {
      targets.forEach((el) => el.classList.add("is-revealed"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.02, rootMargin: "0px 0px -16px 0px" },
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isAppWheelOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsAppWheelOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isAppWheelOpen]);

  const playSpiderClickSound = async () => {
    const AudioContextClass = window.AudioContext;
    if (!AudioContextClass) return;

    const audioContext = audioContextRef.current ?? new AudioContextClass();
    audioContextRef.current = audioContext;
    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }

    const now = audioContext.currentTime;
    const master = audioContext.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.16, now + 0.015);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    master.connect(audioContext.destination);

    const webSnap = audioContext.createOscillator();
    webSnap.type = "triangle";
    webSnap.frequency.setValueAtTime(860, now);
    webSnap.frequency.exponentialRampToValueAtTime(230, now + 0.19);
    webSnap.connect(master);
    webSnap.start(now);
    webSnap.stop(now + 0.2);

    const webPulse = audioContext.createOscillator();
    webPulse.type = "sine";
    webPulse.frequency.setValueAtTime(170, now + 0.02);
    webPulse.frequency.exponentialRampToValueAtTime(75, now + 0.3);
    webPulse.connect(master);
    webPulse.start(now + 0.02);
    webPulse.stop(now + 0.32);
  };

  const toggleMusic = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    musicInteractedRef.current = true;
    cleanupMusicAutoplayRef.current?.();

    if (isMusicPlaying) {
      audio.pause();
      setIsMusicPlaying(false);
      return;
    }

    try {
      await audio.play();
      setIsMusicPlaying(true);
    } catch {
      setIsMusicPlaying(false);
    }
  };

  const completeLoading = () => {
    setIsLoading(false);
  };

  const selectThemeStyle = (nextStyle: ThemeStyleId) => {
    if (isThemeAnimating || nextStyle === themeStyle) return;

    void playSpiderClickSound();
    setIsThemeAnimating(true);
    setThemeStyle(nextStyle);
    setThemeToast(`SUIT // ${getThemeStyleLabel(nextStyle).toUpperCase()}`);
    if (themeToastTimeoutRef.current) {
      window.clearTimeout(themeToastTimeoutRef.current);
    }
    themeToastTimeoutRef.current = window.setTimeout(() => {
      setThemeToast(null);
    }, 1700);
    themeAnimationTimeoutRef.current = window.setTimeout(() => {
      setIsThemeAnimating(false);
    }, 900);
  };

  const randomizeThemeStyle = () => {
    selectThemeStyle(getRandomThemeStyle(themeStyle));
  };

  const closeFeature = () => setActiveFeature(null);

  const selectSkill = (skillId: string) => {
    setActiveSkillId(skillId);
    setTrackedSkillIds((current) => current.includes(skillId) ? current : [...current, skillId]);
  };

  const wheelOptions = [
    { id: "hirebot", label: "HireBot", icon: <MdAutoAwesome aria-hidden="true" />, action: () => setIsAiOpen(true), x: 0, y: -138 },
    { id: "clock", label: "Local Time", icon: <MdAccessTime aria-hidden="true" />, action: () => setActiveMiniApp("clock"), x: 119, y: -69 },
    { id: "contact", label: "Contact", icon: <MdContactMail aria-hidden="true" />, action: () => setActiveMiniApp("contact"), x: 119, y: 69 },
    { id: "signal", label: "Skills", icon: <MdRadar aria-hidden="true" />, action: () => setActiveMiniApp("signal"), x: -119, y: -69 },
    { id: "game", label: "Local Train", icon: <MdSportsEsports aria-hidden="true" />, action: () => setIsGameOpen(true), x: 0, y: 138 },
    { id: "todo", label: "Todo", icon: <MdChecklist aria-hidden="true" />, action: () => setIsTodoOpen(true), x: -119, y: 69 },
  ];

  return (
    <>
      <main
        data-style={themeStyle}
        data-feature-mode={isFocusMode ? "focus" : activeFeature === "spotlight" ? "spotlight" : undefined}
        className={`portfolio-shell min-h-screen overflow-x-clip px-4 py-16 sm:px-8 sm:py-20 lg:px-36 lg:py-16 ${isThemeAnimating ? "is-theme-switching" : ""} ${!isLoading ? "is-ready" : ""}`}
      >
        <PatternHoverGlow themeStyle={themeStyle} />
        <div className="scroll-progress-track" aria-hidden="true">
          <div ref={scrollProgressRef} className="scroll-progress-bar" />
        </div>
        <audio
          ref={audioRef}
          src={sampleMusic}
          loop
          preload="auto"
          aria-hidden="true"
        />
        <FloatingHeader
          themeStyle={themeStyle}
          isThemeAnimating={isThemeAnimating}
          onThemeStyleChange={randomizeThemeStyle}
          isAppWheelOpen={isAppWheelOpen}
          onToggleAppWheel={() => setIsAppWheelOpen((open) => !open)}
          isMusicPlaying={isMusicPlaying}
          onToggleMusic={() => { void toggleMusic(); }}
          isReady={!isLoading}
        />
        {isAppWheelOpen && (
          <div
            className="app-wheel-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setIsAppWheelOpen(false);
            }}
          >
            <div className="app-wheel" role="menu" aria-label="Portfolio mini-app wheel">
              <div className="app-wheel-ring" aria-hidden="true" />
              <div className="app-wheel-center" aria-hidden="true">
                <img src={happySpinCatGif} alt="" className="app-wheel-cat" />
                <strong>APPS</strong>
              </div>
              {wheelOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="app-wheel-option"
                  style={{ "--wheel-x": `${option.x}px`, "--wheel-y": `${option.y}px` } as React.CSSProperties}
                  onClick={() => {
                    option.action();
                    setIsAppWheelOpen(false);
                  }}
                  role="menuitem"
                  aria-label={option.label}
                >
                  <span className="app-wheel-option-icon">{option.icon}</span>
                  <small>{option.label}</small>
                </button>
              ))}
              <div className="app-wheel-spider" aria-hidden="true">
                <img src={spiderWheelAvatar} alt="" />
              </div>
            </div>
          </div>
        )}
        {isLoading && <LoadingScreen onComplete={completeLoading} />}
        <SheryFX />
        <MicroInteractionsFX />
        {availabilityToast && (
          <div className="availability-toast" role="status" aria-live="polite">
            <span className="availability-toast-dot" aria-hidden="true" />
            <span>{availabilityToast}</span>
          </div>
        )}
        {themeToast && (
          <div className="theme-switch-toast" role="status" aria-live="polite">
            <span className="theme-switch-toast-dot" aria-hidden="true" />
            <span>{themeToast}</span>
          </div>
        )}
        <Intro
          themeStyle={themeStyle}
          onThemeStyleChange={randomizeThemeStyle}
          onOpenAi={() => setIsAiOpen(true)}
        />
        <VideoCallWidget />
        <ProjectsShowcase />

        <WorkflowShowcase />

        <div className="reveal-section">
          <SpideyTracker
            activeSkillId={activeSkillId}
            trackedSkillIds={trackedSkillIds}
            onSelectSkill={selectSkill}
          />
        </div>

        <section id="hire-me" className="hire-me-banner reveal-section" aria-labelledby="hire-me-title">
          <div className="hire-me-media" data-scroll data-scroll-speed="0.05">
            <span className="hire-me-speech">hire me.</span>
            <img
              src={whiskersCatGif}
              alt="Me waiting for you to hire me"
              className="hire-me-gif"
            />
          </div>
          <div className="hire-me-copy">
            <h2 id="hire-me-title">Hire me.</h2>
            <p>
              Looking for someone who ships tactile interfaces, clean React/TypeScript, Web3 builds, and n8n + AI automations fast? Let&apos;s talk.
            </p>
          </div>
          <div className="hire-me-actions">
            <a
              href="mailto:avhinaaw@gmail.com?subject=Hiring%20Enquiry%20-%20Abhinav%20Tiwari"
              className="hire-me-primary shery-magnet"
            >
              Hire Me ↗
            </a>
            <button
              type="button"
              onClick={() => setIsAiOpen(true)}
              className="hire-me-secondary"
            >
              Ask HireBot
            </button>
          </div>
        </section>

        <footer className="portfolio-footer reveal-section" aria-label="Portfolio sign-off">
          <div className="portfolio-footer-left">
            <img
              src={loveCatGif}
              alt="Cute cat sending hearts"
              className="portfolio-footer-gif"
              data-scroll
              data-scroll-speed="-0.04"
            />
            <div>
              <p className="portfolio-footer-kicker">THANKS FOR SCROLLING</p>
              <strong>Abhinav Tiwari — Coding interfaces, pipelines &amp; AI.</strong>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsLiveChatOpen(true)}
            className="portfolio-footer-cta shery-magnet"
            aria-haspopup="dialog"
            aria-expanded={isLiveChatOpen}
          >
            {liveChatBadge.active && <span className="portfolio-footer-cta-dot" aria-hidden="true" />}
            <span>{liveChatBadge.active ? "Live chat" : "Say hi ↗"}</span>
            {liveChatBadge.unread > 0 && (
              <span className="portfolio-footer-cta-badge" aria-label={`${liveChatBadge.unread} unread messages`}>
                {liveChatBadge.unread}
              </span>
            )}
          </button>
        </footer>

        <TodoModal isOpen={isTodoOpen} onClose={() => setIsTodoOpen(false)} />
        <GameModal isOpen={isGameOpen} onClose={() => setIsGameOpen(false)} />
        <MiniAppModal app={activeMiniApp} onClose={() => setActiveMiniApp(null)} />
        <AiAssistantModal isOpen={isAiOpen} onClose={() => setIsAiOpen(false)} />
        <LiveChatModal
          isOpen={isLiveChatOpen}
          onClose={() => setIsLiveChatOpen(false)}
          onSessionBadgeChange={setLiveChatBadge}
        />
        <FeatureActionModal
          action={activeFeature}
          onClose={closeFeature}
          onToggleFocusMode={() => setIsFocusMode((current) => !current)}
          isFocusMode={isFocusMode}
        />
      </main>
    </>
  );
};

const App = () => {
  const isAdminRoute = window.location.pathname === "/admin-meet";

  useEffect(() => {
    const destroyLocomotive = initLocomotiveScroll();
    let rafId = 0;

    const scheduleResize = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        resizeLocomotiveScroll();
      });
    };

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(scheduleResize)
        : null;
    resizeObserver?.observe(document.body);
    void document.fonts?.ready.then(scheduleResize);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      destroyLocomotive();
    };
  }, [isAdminRoute]);

  return isAdminRoute ? <AdminMeetPage /> : <PortfolioApp />;
};

export default App;
