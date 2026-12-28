import { useEffect, useRef, useState } from "react";
import { FaLinkedin, FaGithub } from "react-icons/fa6";
import { SiMailtrap, SiGoogledocs } from "react-icons/si";
import { MdArrowOutward, MdAutoAwesome, MdBolt } from "react-icons/md";
import HeroCharacters from "./HeroCharacters";
import spiderLogo from "../assets/spider_man_logo.png";
import spiderHeroPop from "../assets/spider_man_left.png";
import resoluteLogo from "../assets/resolute_solutions.jpg";
import {
  getThemeStyleLabel,
  type ThemeStyleId,
} from "../data/ThemeStyle";
import beatboxingCatGif from "../assets/gifs/beatboxing-cat-cat.gif";
import catCuteGif from "../assets/gifs/cat-cute.gif";
import catFlowersGif from "../assets/gifs/cat-flowers-cat-flower.gif";
import catLikeGif from "../assets/gifs/cat-like.gif";
import catThumbsUpGif from "../assets/gifs/cat-thumbs-up.gif";
import crunchyCatGif from "../assets/gifs/crunchy-cat.gif";
import elgatitoFlowersGif from "../assets/gifs/elgatitolover-elgatito-flowers.gif";
import elgatitoLovesGif from "../assets/gifs/elgatitolover-elgatitoloves.gif";
import glaringCatGif from "../assets/gifs/glaring-cat.gif";
import happyCatGif from "../assets/gifs/happy-cat.gif";
import typingFastGif from "../assets/gifs/typing-fast.gif";
import whiskersCatGif from "../assets/gifs/whiskers-mr-whiskers.gif";
import happySpinCatGif from "../assets/gifs/хаппи-happy-cat.gif";

type IntroProps = {
  themeStyle: ThemeStyleId;
  isThemeAnimating: boolean;
  onThemeStyleChange: () => void;
  onOpenAi: () => void;
};

type HoverGifItem = {
  src: string;
  tag: string;
};

type TrailCard = {
  id: number;
  src: string;
  tag: string;
  x: number;
  y: number;
  tilt: number;
};

const hoverGifs: HoverGifItem[] = [
  { src: typingFastGif, tag: "01 // 3AM HOTFIX" },
  { src: glaringCatGif, tag: "02 // SUS CODE" },
  { src: catThumbsUpGif, tag: "03 // LGTM" },
  { src: beatboxingCatGif, tag: "04 // BEATBOX" },
  { src: crunchyCatGif, tag: "05 // CRUNCH" },
  { src: happySpinCatGif, tag: "06 // HAPPI" },
  { src: catLikeGif, tag: "07 // +1 VIBE" },
  { src: catFlowersGif, tag: "08 // FOR YOU" },
  { src: catCuteGif, tag: "09 // MEOW" },
  { src: whiskersCatGif, tag: "10 // HIRE ME" },
  { src: happyCatGif, tag: "11 // VIBING" },
  { src: elgatitoFlowersGif, tag: "12 // FLOWERS" },
  { src: elgatitoLovesGif, tag: "13 // HEARTS" },
];

const marqueeItems = [
  "REACT + TYPESCRIPT",
  "N8N AUTOMATIONS",
  "CI/CD PIPELINES",
  "AI INTEGRATIONS",
  "WEB3 + SMART CONTRACTS",
  "MOTION & SHADERS",
  "DESIGN SYSTEMS",
  "DOCKER + ANDROID SDK",
  "FULL-STACK SHIPPING",
];

const Intro = ({
  themeStyle,
  isThemeAnimating,
  onThemeStyleChange,
  onOpenAi,
}: IntroProps) => {
  const activeStyleLabel = getThemeStyleLabel(themeStyle);

  const [isHoveringText, setIsHoveringText] = useState(false);
  const [activeGifIdx, setActiveGifIdx] = useState(0);
  const [swapKey, setSwapKey] = useState(0);
  const [trailCards, setTrailCards] = useState<TrailCard[]>([]);

  const followerRef = useRef<HTMLDivElement>(null);
  const isHoveringRef = useRef(false);
  const targetPosRef = useRef({ x: 0, y: 0 });
  const currentPosRef = useRef({ x: 0, y: 0 });
  const lastSpawnPosRef = useRef({ x: 0, y: 0 });
  const activeGifIdxRef = useRef(0);
  const trailIdRef = useRef(0);

  const pickRandomGifIndex = (exclude: number) => {
    if (hoverGifs.length <= 1) return 0;
    let next = Math.floor(Math.random() * hoverGifs.length);
    if (next === exclude) {
      next = (next + 1 + Math.floor(Math.random() * (hoverGifs.length - 1))) % hoverGifs.length;
    }
    return next;
  };

  const followerRafRef = useRef(0);

  const stopFollowerLoop = () => {
    if (followerRafRef.current) {
      window.cancelAnimationFrame(followerRafRef.current);
      followerRafRef.current = 0;
    }
  };

  const startFollowerLoop = () => {
    if (followerRafRef.current) return;
    const tick = () => {
      followerRafRef.current = 0;
      const el = followerRef.current;
      if (!el || !isHoveringRef.current) return;

      const cur = currentPosRef.current;
      const tgt = targetPosRef.current;
      const prevX = cur.x;
      cur.x += (tgt.x - cur.x) * 0.16;
      cur.y += (tgt.y - cur.y) * 0.16;

      const vx = cur.x - prevX;
      const tilt = Math.max(-10, Math.min(10, vx * 0.45));
      el.style.transform = `translate3d(${cur.x}px, ${cur.y}px, 0) translate(-42%, -78%) rotate(${tilt}deg)`;
      followerRafRef.current = window.requestAnimationFrame(tick);
    };
    followerRafRef.current = window.requestAnimationFrame(tick);
  };

  useEffect(() => stopFollowerLoop, []);

  const canShowHoverMedia = () =>
    window.matchMedia("(pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const spawnNextGif = (x: number, y: number, addTrailGhost: boolean) => {
    const prevIdx = activeGifIdxRef.current;
    if (addTrailGhost) {
      const prevGif = hoverGifs[prevIdx];
      trailIdRef.current += 1;
      const ghostId = trailIdRef.current;
      const ghost: TrailCard = {
        id: ghostId,
        src: prevGif.src,
        tag: prevGif.tag,
        x: currentPosRef.current.x,
        y: currentPosRef.current.y,
        tilt: (Math.random() - 0.5) * 14,
      };
      setTrailCards((prev) => [...prev.slice(-2), ghost]);
      window.setTimeout(() => {
        setTrailCards((prev) => prev.filter((item) => item.id !== ghostId));
      }, 480);
    }

    const nextIdx = pickRandomGifIndex(prevIdx);
    activeGifIdxRef.current = nextIdx;
    lastSpawnPosRef.current = { x, y };
    setActiveGifIdx(nextIdx);
    setSwapKey((k) => k + 1);
  };

  const handleHeadlinePointerEnter = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!canShowHoverMedia()) return;
    const x = event.clientX;
    const y = event.clientY;
    targetPosRef.current = { x, y };
    currentPosRef.current = { x, y };
    isHoveringRef.current = true;
    setIsHoveringText(true);
    spawnNextGif(x, y, false);
    startFollowerLoop();

    if (followerRef.current) {
      followerRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-42%, -78%) rotate(0deg)`;
    }
  };

  const handleHeadlinePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isHoveringRef.current) return;
    const x = event.clientX;
    const y = event.clientY;
    targetPosRef.current = { x, y };

    const distSinceSwap = Math.hypot(
      x - lastSpawnPosRef.current.x,
      y - lastSpawnPosRef.current.y,
    );
    if (distSinceSwap >= 115) {
      spawnNextGif(x, y, true);
    }
  };

  const handleHeadlinePointerLeave = () => {
    isHoveringRef.current = false;
    stopFollowerLoop();
    setIsHoveringText(false);
  };

  const handleWordHover = (event: React.PointerEvent<HTMLSpanElement>) => {
    if (!isHoveringRef.current) return;
    const distSinceSwap = Math.hypot(
      event.clientX - lastSpawnPosRef.current.x,
      event.clientY - lastSpawnPosRef.current.y,
    );
    if (distSinceSwap >= 45) {
      spawnNextGif(event.clientX, event.clientY, true);
    }
  };

  const activeGif = hoverGifs[activeGifIdx];

  return (
    <header className="intro-hero">
      <button
        type="button"
        onClick={onThemeStyleChange}
        className={`shery-magnet theme-style-trigger theme-style-icon inline-flex h-11 w-11 items-center justify-center rounded-full transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current ${isThemeAnimating ? "is-animating" : ""}`}
        aria-label={`Current style: ${activeStyleLabel}. Click to switch visual style.`}
        title={`Style: ${activeStyleLabel} — click to switch`}
      >
        <img
          src={spiderLogo}
          alt=""
          aria-hidden="true"
          className="theme-style-spider-icon h-7 w-7 object-contain"
        />
        <img
          src={spiderHeroPop}
          alt=""
          aria-hidden="true"
          className="theme-style-avatar"
        />
      </button>

      <div className="intro-stage-grid">
        <div className="intro-left-col">
          <div className="intro-meta-row">
            <div className="intro-status-pill">
              <span className="intro-status-dot" aria-hidden="true" />
              <span className="intro-status-copy">
                Frontend Dev at <strong>Resolute Solutions</strong>
              </span>
              <img
                src={resoluteLogo}
                alt="Resolute Solutions logo"
                className="h-5 w-5 rounded-full object-contain"
              />
            </div>

            <button
              type="button"
              onClick={onThemeStyleChange}
              className="intro-suit-pill"
              aria-label={`Active suit ${activeStyleLabel}. Click to swap theme`}
            >
              <MdBolt aria-hidden="true" />
              <span>SUIT // {activeStyleLabel}</span>
              <small>SWAP ↻</small>
            </button>
          </div>

          <div
            className={`intro-headline-block ${isHoveringText ? "is-text-hovered" : ""}`}
            onPointerEnter={handleHeadlinePointerEnter}
            onPointerMove={handleHeadlinePointerMove}
            onPointerLeave={handleHeadlinePointerLeave}
          >
            <p className="intro-eyebrow">
              <span>00 // PORTFOLIO</span>
              <span aria-hidden="true">·</span>
              <span>BLR, IN</span>
              <span aria-hidden="true">·</span>
              <span>SHIPPING DAILY</span>
            </p>

            <h1 className="intro-title">
              <span className="intro-line-mask">
                <span className="intro-line" style={{ "--line-delay": "0ms" } as React.CSSProperties}>
                  Hi, I&apos;m{" "}
                  <span className="intro-name-accent intro-hover-word" onPointerEnter={handleWordHover}>
                    Abhinav
                  </span>
                  .
                </span>
              </span>
              <span className="intro-line-mask">
                <span className="intro-line" style={{ "--line-delay": "90ms" } as React.CSSProperties}>
                  <span className="intro-hover-word" onPointerEnter={handleWordHover}>
                    Coder
                  </span>{" "}
                  that{" "}
                  <span className="intro-hover-word" onPointerEnter={handleWordHover}>
                    Designs
                  </span>
                  ,
                </span>
              </span>
              <span className="intro-line-mask">
                <span className="intro-line intro-line--sub" style={{ "--line-delay": "180ms" } as React.CSSProperties}>
                  Builds{" "}
                  <span className="intro-hover-word" onPointerEnter={handleWordHover}>
                    Pipelines
                  </span>{" "}
                  &amp;{" "}
                  <span className="intro-hover-word" onPointerEnter={handleWordHover}>
                    AI
                  </span>
                  <span className="intro-sticker" aria-hidden="true">
                    CODE × UI × OPS × AI
                  </span>
                </span>
              </span>
            </h1>

            <p className="intro-lead">
              Tactile web interfaces, zero-fluff automation flows, AI integrations, Web3 builds, and CI/CD runners — crafted with kinetic energy.
            </p>
          </div>

          <nav className="intro-socials" aria-label="Social and resume links">
            <a
              href="https://www.linkedin.com/in/abhinav-tiwari-945093232/"
              target="_blank"
              rel="noopener noreferrer"
              className="intro-social-chip shery-magnet"
            >
              <FaLinkedin aria-hidden="true" />
              <span>LinkedIn</span>
              <MdArrowOutward className="intro-social-arrow" aria-hidden="true" />
            </a>
            <a
              href="https://github.com/Avhinaw"
              target="_blank"
              rel="noopener noreferrer"
              className="intro-social-chip shery-magnet"
            >
              <FaGithub aria-hidden="true" />
              <span>GitHub</span>
              <MdArrowOutward className="intro-social-arrow" aria-hidden="true" />
            </a>
            <a
              href="mailto:avhinaaw@gmail.com"
              target="_blank"
              rel="noopener noreferrer"
              className="intro-social-chip shery-magnet"
            >
              <SiMailtrap aria-hidden="true" />
              <span>Email</span>
              <MdArrowOutward className="intro-social-arrow" aria-hidden="true" />
            </a>
            <a
              href="https://drive.google.com/file/d/1TyevSrtqwozTGnyo1FLJQhrcgQcMLyZP/view?usp=sharing"
              target="_blank"
              rel="noopener noreferrer"
              className="intro-social-chip intro-social-chip--accent shery-magnet"
            >
              <SiGoogledocs aria-hidden="true" />
              <span>Resume</span>
              <MdArrowOutward className="intro-social-arrow" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={onOpenAi}
              className="intro-social-chip shery-magnet"
              aria-label="Open HireBot AI assistant"
            >
              <MdAutoAwesome aria-hidden="true" />
              <span>Ask AI</span>
              <MdArrowOutward className="intro-social-arrow" aria-hidden="true" />
            </button>
          </nav>
        </div>

        <HeroCharacters />
      </div>

      <div className="hero-hover-layer" aria-hidden="true">
        {trailCards.map((ghost) => (
          <div
            key={ghost.id}
            className="hero-hover-ghost"
            style={
              {
                transform: `translate3d(${ghost.x}px, ${ghost.y}px, 0) translate(-42%, -78%) rotate(${ghost.tilt}deg)`,
              } as React.CSSProperties
            }
          >
            <img src={ghost.src} alt="" />
          </div>
        ))}

        <div
          ref={followerRef}
          className={`hero-hover-card ${isHoveringText ? "is-visible" : ""}`}
        >
          <div key={swapKey} className="hero-hover-card-inner">
            <img src={activeGif.src} alt="" />
            <span className="hero-hover-card-tag">{activeGif.tag}</span>
          </div>
          <span className="hero-hover-pill">
            <MdArrowOutward />
          </span>
        </div>
      </div>

      <div className="hero-marquee" aria-hidden="true" data-scroll data-scroll-speed="0.04">
        <div className="hero-marquee-track">
          {[0, 1].map((dup) => (
            <div className="hero-marquee-group" key={dup}>
              {marqueeItems.map((item, idx) => (
                <span className="hero-marquee-item" key={`${dup}-${item}`}>
                  <span className={idx % 2 === 0 ? "is-solid" : "is-outline"}>{item}</span>
                  <i>✦</i>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </header>
  );
};

export default Intro;
