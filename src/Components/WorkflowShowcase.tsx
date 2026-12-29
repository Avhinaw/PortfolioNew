import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useBlackholeValue } from "../hooks/useBlackholePresence";
import {
  MdArrowBack,
  MdArrowForward,
  MdBolt,
  MdCheckCircle,
  MdClose,
  MdPlayArrow,
  MdZoomIn,
} from "react-icons/md";
import {
  getSmoothScrollY,
  isSmoothScrollActive,
  smoothScrollTo,
  subscribeSmoothScroll,
} from "../services/smoothScroll";
import {
  BlackholeCanvasEngine,
  readThemePalette,
  type BlackholePalette,
} from "./workflowBlackholeCanvas";
import clinikoSyncImage from "../assets/Cliniko-GetUpdatePatients-n8n.webp";
import consentTagsImage from "../assets/DND-tags.webp";

type WorkflowImage = {
  src: string;
  alt: string;
  caption: string;
  variant?: "wide" | "portrait";
};

type WorkflowReceipt = {
  label: string;
  value: string;
};

type Workflow = {
  category: string;
  vibeBadge: string;
  shortLabel: string;
  title: string;
  description: string;
  genzTagline: string;
  tools: string[];
  abductionTokens: string[];
  receipts: WorkflowReceipt[];
  steps: Array<{ title: string; detail: string }>;
  images?: WorkflowImage[];
  consentBranches?: Array<{ title: string; detail: string; tags: string; allowed: boolean }>;
};

const workflows: Workflow[] = [
  {
    category: "CI/CD // NO MANUAL L'S",
    vibeBadge: "AFK COMPILER ⚡",
    shortLabel: "APK CI/CD",
    title: "Auto-Cooking Android APKs",
    description: "User clicks one button, Docker + GitHub Actions lock in and compile the whole React Native APK while we touch grass.",
    genzTagline: "Zero manual Gradle pain. Trigger, cook, drop the APK link.",
    tools: ["GitHub Actions", "Docker", "Android SDK", "Gradle"],
    abductionTokens: ["A", "P", "K", "DOCKER", "GRADLE", "CI/CD", "BUILD", "SHIP", "⚡"],
    receipts: [
      { label: "HUMAN CLICKS", value: "1 TOTAL" },
      { label: "BUILD ENV", value: "DOCKERIZED" },
      { label: "DELIVERY", value: "AUTO-PING" },
    ],
    steps: [
      { title: "Drop the Request", detail: "User smashes build on the site — webhook wakes up instantly." },
      { title: "Let Gradle Cook", detail: "Docker + Android SDK spin up and compile the React Native bundle." },
      { title: "Yeet to Target", detail: "Freshly signed APK deploys straight to the release bucket. Zero drama." },
      { title: "Ping & Download", detail: "User gets an instant alert with a ready-to-install APK link." },
    ],
  },
  {
    category: "AI // MAIN CHARACTER TRIP",
    vibeBadge: "NO 47 TABS ✈️",
    shortLabel: "AI Trip Flow",
    title: "Idea to Full Trip Plan",
    description: "Spill chaotic destination vibes and dates — the AI flow shapes them into a clean, explore-ready itinerary in seconds.",
    genzTagline: "From 'we should go somewhere' to an actual locked-in itinerary.",
    tools: ["React", "AI", "Travel Data"],
    abductionTokens: ["A", "I", "TRIP", "ROUTE", "PLAN", "VIBES", "LLM", "BOOK", "✦"],
    receipts: [
      { label: "TABS SAVED", value: "47+ CLOSED" },
      { label: "VIBE CHECK", value: "PASSED" },
      { label: "OUTPUT", value: "READY TO BOOK" },
    ],
    steps: [
      { title: "Spill the Vibes", detail: "Collect destination, dates, budget, and chaotic side-quest interests." },
      { title: "AI Cooks the Route", detail: "LLM flow turns raw moodboards into a realistic day-by-day route." },
      { title: "Serve the Plan", detail: "Drops clean, clickable trip cards ready to explore immediately." },
    ],
  },
  {
    category: "N8N // ZERO DUPE ERA",
    vibeBadge: "DATA GLOW-UP 🧠",
    shortLabel: "n8n Sync",
    title: "Patient Sync & Consent Flow",
    description: "Scheduled n8n cron grabs Cliniko patients, deletes the clones, stacks clinic + appointment lore, and keeps marketing DND strictly legal.",
    genzTagline: "Deduplicated contacts, enriched lore, and respectful DND routing.",
    tools: ["Cliniko", "n8n", "GoHighLevel", "Email DND", "SMS DND"],
    abductionTokens: ["N", "8", "N", "SYNC", "CLINIKO", "DEDUPE", "GHL", "DND", "01"],
    receipts: [
      { label: "CLONE RECORDS", value: "DELETED" },
      { label: "LORE ADDED", value: "CLINIC + VISITS" },
      { label: "DND SAFETY", value: "LOCKED IN" },
    ],
    steps: [
      { title: "Cron Wakes Up", detail: "Schedule trigger fires two Cliniko queries and splits the payload." },
      { title: "Bye-Bye Clones", detail: "Appends both streams and deduplicates repeat patients. Clean records only." },
      { title: "Stack the Lore", detail: "Attaches clinic, latest practitioner, visit count & last-seen spot." },
      { title: "Sync to GHL", detail: "Filters missing GoHighLevel IDs, then creates or updates contacts." },
    ],
    consentBranches: [
      {
        title: "Said Yes ✅",
        detail: "Email DND stays OFF. SMS DND only flips if separate SMS opt-in says green light.",
        tags: "+ accepted_email_marketing · - email opt-out",
        allowed: true,
      },
      {
        title: "No Spam Zone 🚫",
        detail: "Email DND locks ON immediately. Zero unsolicited blasts. SMS stays chill unless subscribed.",
        tags: "+ email opt-out · - accepted_email_marketing",
        allowed: false,
      },
    ],
    images: [
      {
        src: clinikoSyncImage,
        alt: "Scheduled n8n workflow fetching Cliniko patient records, merging and deduplicating results, enriching them with clinic, practitioner and appointment data, then creating or updating GoHighLevel contacts.",
        caption: "n8n cron: Cliniko fetch → dedupe → lore enrich → GHL sync",
        variant: "wide",
      },
      {
        src: consentTagsImage,
        alt: "GoHighLevel automation checking email marketing consent and adding or removing tags based on the consent value.",
        caption: "GHL consent gatekeeper & DND tag swap",
        variant: "portrait",
      },
    ],
  },
];

const SLOT_SIZE = 1 / workflows.length;
const SHOWCASE_END = 0.42;
const SUCK_END = 0.94;
const NEXT_SECTION_HANDOFF_PROGRESS = 0.99;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type CardState = "queued" | "showcase" | "sucking" | "absorbed";

type WorkflowMetrics = {
  sectionTop: number;
  scrollable: number;
  viewportWidth: number;
  viewportHeight: number;
  cardWidth: number;
  cardHeight: number;
  reducedMotion: boolean;
};

type HudSnapshot = {
  activeIndex: number;
  phase: "showcase" | "sucking" | "absorbed";
  cardStates: CardState[];
};

const WorkflowShowcase = () => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [zoomedImage, setZoomedImage] = useState<WorkflowImage | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [simRunning, setSimRunning] = useState(false);
  const [simDone, setSimDone] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>({
    activeIndex: 0,
    phase: "showcase",
    cardStates: ["showcase", "queued", "queued"],
  });

  const { renderedValue: renderedIndex, isClosing: isWorkflowClosing } = useBlackholeValue(selectedIndex);
  const { renderedValue: renderedZoomedImage, isClosing: isImageClosing } = useBlackholeValue(zoomedImage);

  const selectedWorkflow = selectedIndex !== null ? workflows[selectedIndex] : null;
  const renderedWorkflow = renderedIndex !== null ? workflows[renderedIndex] : null;
  const simTimerRef = useRef<number | undefined>(undefined);

  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const leftWordRef = useRef<HTMLSpanElement>(null);
  const rightWordRef = useRef<HTMLSpanElement>(null);
  const progressFillRef = useRef<HTMLDivElement>(null);

  const metricsRef = useRef<WorkflowMetrics | null>(null);
  const scrollYRef = useRef(0);
  const prevScrollYRef = useRef(0);
  const progressRef = useRef(0);
  const isInViewportRef = useRef(false);
  const handoffTriggeredRef = useRef(false);
  const hudKeyRef = useRef("");

  // Blackhole physics state (viewport-local pixels: left/right hover + anchored top lane)
  const pointerActiveRef = useRef(false);
  const pointerTargetXRef = useRef(0);
  const bhPosRef = useRef({ x: 0, y: 0, vx: 0, vy: 0, initialized: false });
  const cardFollowRef = useRef({ x: 0, initialized: false });
  const pulseRef = useRef(0);
  const prevAbsorbedCountRef = useRef(0);
  const engineRef = useRef<BlackholeCanvasEngine | null>(null);
  const paletteRef = useRef<BlackholePalette | null>(null);

  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const imageCloseButtonRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const imageTriggerRef = useRef<HTMLButtonElement | null>(null);
  const zoomedImageRef = useRef<WorkflowImage | null>(null);

  const isWorkflowOpen = selectedWorkflow !== null;

  const scrollToNextSection = useCallback(() => {
    const section = sectionRef.current;
    if (!section) return;
    const nextEl = section.nextElementSibling as HTMLElement | null;
    if (!nextEl) return;
    handoffTriggeredRef.current = true;
    smoothScrollTo(nextEl, { duration: 0.72, offset: -20 });
  }, []);

  const updateScene = useCallback((dt: number, elapsedSec: number) => {
    const metrics = metricsRef.current;
    const canvas = canvasRef.current;
    if (!metrics) return;

    const {
      sectionTop,
      scrollable,
      viewportWidth: vw,
      viewportHeight: vh,
      cardWidth,
      cardHeight,
      reducedMotion,
    } = metrics;

    const prevProgress = progressRef.current;
    const prevScrollY = prevScrollYRef.current;
    const currentScrollY = scrollYRef.current;
    prevScrollYRef.current = currentScrollY;

    const rawProgress = (currentScrollY - sectionTop) / scrollable;
    const progress = clamp(rawProgress, 0, 1);
    progressRef.current = progress;

    if (progress < 0.86) {
      handoffTriggeredRef.current = false;
    } else if (
      !reducedMotion &&
      !handoffTriggeredRef.current &&
      prevProgress < NEXT_SECTION_HANDOFF_PROGRESS &&
      progress >= NEXT_SECTION_HANDOFF_PROGRESS &&
      currentScrollY > prevScrollY &&
      currentScrollY <= sectionTop + scrollable + vh * 0.35
    ) {
      scrollToNextSection();
    }

    if (progressFillRef.current) {
      progressFillRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
    }

    // Blackhole anchored vertical lane + left/right cursor-following position
    const idleX = vw * 0.5 + (reducedMotion ? 0 : Math.sin(elapsedSec * 0.55) * Math.min(vw * 0.08, 52));
    const laneY = clamp(vh * 0.23, 114, vh * 0.27) + (reducedMotion ? 0 : Math.cos(elapsedSec * 0.9) * 6);

    const bh = bhPosRef.current;
    if (!bh.initialized) {
      bh.x = idleX;
      bh.y = laneY;
      bh.vx = 0;
      bh.vy = 0;
      bh.initialized = true;
    }

    const goalX = pointerActiveRef.current ? pointerTargetXRef.current : idleX;

    if (reducedMotion) {
      bh.x = idleX;
      bh.y = laneY;
      bh.vx = 0;
      bh.vy = 0;
    } else {
      const followRate = pointerActiveRef.current ? 9.5 : 4.2;
      const alpha = 1 - Math.exp(-followRate * Math.min(dt, 0.05));
      const prevX = bh.x;
      const prevY = bh.y;
      bh.x = lerp(bh.x, goalX, alpha);
      bh.y = laneY;
      const safeDt = Math.max(dt, 0.004);
      bh.vx = lerp(bh.vx, (bh.x - prevX) / safeDt, 0.35);
      bh.vy = lerp(bh.vy, (bh.y - prevY) / safeDt, 0.35);
    }

    // Card resting spotlight center (horizontally tracks the blackhole with magnetic lag)
    const minRestY = cardHeight * 0.5 + 104;
    const maxRestY = Math.max(minRestY, vh - cardHeight * 0.5 - 74);
    const minCardX = Math.min(vw * 0.5, cardWidth * 0.5 + 18);
    const maxCardX = Math.max(vw * 0.5, vw - cardWidth * 0.5 - 18);
    const cardGoalX = reducedMotion ? vw * 0.5 : clamp(bh.x, minCardX, maxCardX);

    const cardFollow = cardFollowRef.current;
    if (!cardFollow.initialized || reducedMotion) {
      cardFollow.x = cardGoalX;
      cardFollow.initialized = true;
    } else {
      const cardAlpha = 1 - Math.exp(-6.5 * Math.min(dt, 0.05));
      cardFollow.x = lerp(cardFollow.x, cardGoalX, cardAlpha);
    }

    const restX = cardFollow.x;
    const restY = clamp(vh * 0.62, minRestY, maxRestY);
    const leadLag = bh.x - restX;

    let activeIndex = 0;
    let activeSuckT = 0;
    let activeCardX = restX;
    let activeCardY = restY;
    let hasActiveTarget = false;
    const cardStates: CardState[] = [];
    const absorbedIndices: number[] = [];

    if (reducedMotion) {
      const idx = clamp(Math.floor(progress * workflows.length), 0, workflows.length - 1);
      activeIndex = idx;
      for (let i = 0; i < workflows.length; i += 1) {
        const card = cardRefs.current[i];
        const isCurrent = i === idx;
        cardStates.push(isCurrent ? "showcase" : i < idx ? "absorbed" : "queued");
        if (i < idx) absorbedIndices.push(i);
        if (!card) continue;
        card.style.transform = `translate3d(${restX.toFixed(1)}px, ${restY.toFixed(1)}px, 0) translate(-50%, -50%) scale(${isCurrent ? 1 : 0.9})`;
        card.style.opacity = isCurrent ? "1" : "0";
        card.style.zIndex = isCurrent ? "6" : "2";
        card.style.pointerEvents = isCurrent ? "auto" : "none";
        card.style.setProperty("--suck", "0");
        card.dataset.active = isCurrent ? "true" : "false";
        card.dataset.sucking = "false";
      }
      hasActiveTarget = true;
      activeCardX = restX;
      activeCardY = restY;
    } else {
      for (let i = 0; i < workflows.length; i += 1) {
        const card = cardRefs.current[i];
        const slotStart = i * SLOT_SIZE;
        const local = (progress - slotStart) / SLOT_SIZE;

        let x = restX;
        let y = restY;
        let scaleX = 1;
        let scaleY = 1;
        let rotDeg = 0;
        let opacity = 0;
        let zIndex = 4;
        let suckT = 0;
        let state: CardState = "queued";

        if (i > 0 && local < 0) {
          // Smoothly emerge from below as previous card gets sucked up
          const enterWindow = 0.28;
          const enterT = easeOutCubic(clamp((local + enterWindow) / enterWindow, 0, 1));
          y = lerp(restY + 78, restY, enterT);
          const s = lerp(0.84, 1, enterT);
          scaleX = s;
          scaleY = s;
          opacity = enterT;
          zIndex = 4;
          state = "queued";
        } else if (local >= 0 && local <= SHOWCASE_END) {
          // Showcase phase: tracks blackhole horizontally with gentle levitation & magnetic tilt
          x = restX;
          y = restY + Math.sin(elapsedSec * 1.6 + i) * 3;
          rotDeg = clamp(leadLag * 0.065, -7, 7);
          scaleX = 1;
          scaleY = 1;
          opacity = 1;
          zIndex = 6;
          suckT = 0;
          state = "showcase";
          activeIndex = i;
          activeSuckT = 0;
          activeCardX = x;
          activeCardY = y;
          hasActiveTarget = true;
        } else if (local > SHOWCASE_END && local <= SUCK_END) {
          // Suction / spaghettification phase: spirals & stretches into live mouse blackhole
          suckT = clamp((local - SHOWCASE_END) / (SUCK_END - SHOWCASE_END), 0, 1);
          const pullEase = Math.pow(suckT, 1.85);
          const dx = bh.x - restX;
          const dy = bh.y - restY;
          const dist = Math.hypot(dx, dy) || 1;
          const swirlSign = i % 2 === 0 ? 1 : -1;
          const spiralAmp = Math.sin(suckT * Math.PI * 1.15) * 44 * (1 - suckT * 0.45) * swirlSign;
          const perpX = -dy / dist;
          const perpY = dx / dist;

          x = lerp(restX, bh.x, pullEase) + perpX * spiralAmp;
          y = lerp(restY, bh.y, pullEase) + perpY * spiralAmp;

          const baseScale = lerp(1, 0.04, Math.pow(suckT, 1.32));
          const stretch = 1 + Math.sin(suckT * Math.PI) * 0.25;
          scaleX = baseScale / Math.sqrt(stretch);
          scaleY = baseScale * stretch;
          rotDeg = suckT * 32 * -swirlSign + clamp(dx * 0.032, -14, 14) * suckT;
          opacity = suckT < 0.76 ? 1 : clamp(1 - (suckT - 0.76) / 0.24, 0, 1);
          zIndex = 7;
          state = "sucking";
          activeIndex = i;
          activeSuckT = suckT;
          activeCardX = x;
          activeCardY = y;
          hasActiveTarget = true;
        } else if (local > SUCK_END) {
          state = "absorbed";
          absorbedIndices.push(i);
          opacity = 0;
          scaleX = 0.04;
          scaleY = 0.04;
          x = bh.x;
          y = bh.y;
          suckT = 1;
          zIndex = 1;
        }

        cardStates.push(state);

        if (card) {
          card.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${rotDeg.toFixed(2)}deg) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`;
          card.style.opacity = opacity.toFixed(3);
          card.style.zIndex = String(zIndex);
          card.style.pointerEvents = opacity > 0.25 && suckT < 0.7 ? "auto" : "none";
          card.style.setProperty("--suck", suckT.toFixed(3));
          card.dataset.active = state === "showcase" || state === "sucking" ? "true" : "false";
          card.dataset.sucking = state === "sucking" ? "true" : "false";
        }
      }
    }

    // Trigger accretion shockwave pulse when a workflow completes suction
    if (absorbedIndices.length > prevAbsorbedCountRef.current) {
      pulseRef.current = 1;
    }
    prevAbsorbedCountRef.current = absorbedIndices.length;
    pulseRef.current = Math.max(0, pulseRef.current - dt * 2.1);

    // Subtle parallax on backdrop FL / OW word toward blackhole
    const wordOffset = clamp(cardWidth * 0.62, 110, 250);
    const bhOffsetX = clamp((bh.x - vw * 0.5) * 0.08, -28, 28);
    const bhOffsetY = clamp((bh.y - vh * 0.25) * 0.06, -18, 18);
    const wordPull = hasActiveTarget ? activeSuckT : 0.6;
    const wordOpacity = lerp(0.16, 0.07, wordPull);

    if (leftWordRef.current) {
      leftWordRef.current.style.transform = `translate3d(${(-wordOffset + bhOffsetX).toFixed(1)}px, ${bhOffsetY.toFixed(1)}px, 0) scale(${lerp(1, 0.88, wordPull).toFixed(3)})`;
      leftWordRef.current.style.opacity = wordOpacity.toFixed(3);
    }
    if (rightWordRef.current) {
      rightWordRef.current.style.transform = `translate3d(${(wordOffset + bhOffsetX).toFixed(1)}px, ${bhOffsetY.toFixed(1)}px, 0) scale(${lerp(1, 0.88, wordPull).toFixed(3)})`;
      rightWordRef.current.style.opacity = wordOpacity.toFixed(3);
    }

    // Update discrete HUD state only when phase/activeIndex/cardStates actually change
    const phase: HudSnapshot["phase"] =
      !reducedMotion && absorbedIndices.length === workflows.length
        ? "absorbed"
        : activeSuckT > 0.04
          ? "sucking"
          : "showcase";
    const hudKey = `${activeIndex}:${phase}:${cardStates.join(",")}`;
    if (hudKey !== hudKeyRef.current) {
      hudKeyRef.current = hudKey;
      setHud({
        activeIndex: phase === "absorbed" ? workflows.length - 1 : activeIndex,
        phase,
        cardStates,
      });
    }

    // Render Blackhole + Tractor Vortex + Abduction Glyphs onto Canvas2D
    if (canvas && !reducedMotion) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        if (!engineRef.current) engineRef.current = new BlackholeCanvasEngine();
        if (!paletteRef.current) {
          paletteRef.current = readThemePalette(sectionRef.current?.closest(".portfolio-shell") ?? null);
        }

        const coreRadius = clamp(Math.min(vw, vh) * 0.068, 32, 48);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        engineRef.current.updateAndRender(ctx, paletteRef.current, {
          width: vw,
          height: vh,
          time: elapsedSec,
          dt,
          bhX: bh.x,
          bhY: bh.y,
          bhVx: bh.vx,
          bhVy: bh.vy,
          coreRadius,
          hasActiveTarget,
          targetX: activeCardX,
          targetY: activeCardY,
          targetHalfW: cardWidth * 0.5,
          targetHalfH: cardHeight * 0.5,
          suckT: activeSuckT,
          abductionTokens: workflows[activeIndex]?.abductionTokens ?? [],
          absorbedIndices,
          pulseIntensity: pulseRef.current,
        });
      }
    }
  }, [scrollToNextSection]);

  const measureMetrics = useCallback(() => {
    const section = sectionRef.current;
    const sticky = stickyRef.current;
    const viewport = viewportRef.current;
    const canvas = canvasRef.current;
    if (!section || !sticky || !viewport) return;

    scrollYRef.current = getSmoothScrollY();
    const sectionTop = window.scrollY + section.getBoundingClientRect().top;
    const scrollable = Math.max(1, section.offsetHeight - sticky.offsetHeight);
    const viewportWidth = viewport.clientWidth;
    const viewportHeight = viewport.clientHeight;
    const firstCard = cardRefs.current[0];
    const cardWidth = firstCard?.offsetWidth || Math.min(viewportWidth * 0.78, 330);
    const cardHeight = firstCard?.offsetHeight || 290;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (canvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.round(viewportWidth * dpr));
      const targetH = Math.max(1, Math.round(viewportHeight * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    }

    paletteRef.current = readThemePalette(section.closest(".portfolio-shell") ?? null);

    metricsRef.current = {
      sectionTop,
      scrollable,
      viewportWidth,
      viewportHeight,
      cardWidth,
      cardHeight,
      reducedMotion,
    };

    updateScene(0.016, performance.now() / 1000);
  }, [updateScene]);

  // Keep palette synced when user switches portfolio suit/theme
  useEffect(() => {
    const shell = sectionRef.current?.closest(".portfolio-shell");
    if (!shell) return;

    const syncPalette = () => {
      paletteRef.current = readThemePalette(shell);
    };
    syncPalette();

    const observer = new MutationObserver(syncPalette);
    observer.observe(shell, { attributes: true, attributeFilter: ["data-style"] });
    return () => observer.disconnect();
  }, []);

  // Scroll + Resize subscriptions
  useEffect(() => {
    let measureRaf = 0;

    const scheduleMeasure = () => {
      if (measureRaf) return;
      measureRaf = window.requestAnimationFrame(() => {
        measureRaf = 0;
        measureMetrics();
      });
    };

    const handleNativeScroll = () => {
      if (isSmoothScrollActive()) return;
      scrollYRef.current = window.scrollY;
      if (!isInViewportRef.current) {
        updateScene(0.016, performance.now() / 1000);
      }
    };

    measureMetrics();
    void document.fonts?.ready.then(scheduleMeasure);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(scheduleMeasure)
        : null;
    if (resizeObserver) {
      if (viewportRef.current) resizeObserver.observe(viewportRef.current);
      if (sectionRef.current) resizeObserver.observe(sectionRef.current);
    }

    const unsubscribeSmooth = subscribeSmoothScroll((lenis) => {
      scrollYRef.current = lenis.scroll;
      if (!isInViewportRef.current) {
        updateScene(0.016, performance.now() / 1000);
      }
    });

    window.addEventListener("scroll", handleNativeScroll, { passive: true });
    window.addEventListener("resize", scheduleMeasure, { passive: true });

    return () => {
      if (measureRaf) window.cancelAnimationFrame(measureRaf);
      unsubscribeSmooth();
      resizeObserver?.disconnect();
      window.removeEventListener("scroll", handleNativeScroll);
      window.removeEventListener("resize", scheduleMeasure);
    };
  }, [measureMetrics, updateScene]);

  // 60fps animation loop only while section is near/in viewport and modal is closed
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      rafId = 0;
      if (!isInViewportRef.current || isWorkflowOpen) return;

      const dt = clamp((now - lastTime) / 1000, 0.001, 0.05);
      lastTime = now;
      scrollYRef.current = getSmoothScrollY();
      updateScene(dt, now / 1000);

      if (!metricsRef.current?.reducedMotion) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    const startLoop = () => {
      if (rafId || !isInViewportRef.current || isWorkflowOpen) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(loop);
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isInViewportRef.current = entry.isIntersecting;
        if (entry.isIntersecting) {
          measureMetrics();
          startLoop();
        } else {
          stopLoop();
        }
      },
      { rootMargin: "160px 0px" },
    );

    observer.observe(section);
    return () => {
      stopLoop();
      observer.disconnect();
    };
  }, [isWorkflowOpen, measureMetrics, updateScene]);

  useEffect(() => {
    if (!isWorkflowOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (zoomedImageRef.current) {
        zoomedImageRef.current = null;
        setZoomedImage(null);
      } else {
        setSelectedIndex(null);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.classList.add("workflow-dialog-open");
    closeButtonRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.classList.remove("workflow-dialog-open");
      triggerRef.current?.focus();
    };
  }, [isWorkflowOpen]);

  useEffect(() => {
    return () => {
      if (simTimerRef.current) window.clearInterval(simTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!zoomedImage) return;
    imageCloseButtonRef.current?.focus();
    return () => imageTriggerRef.current?.focus();
  }, [zoomedImage]);

  const handleViewportPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;
    const viewport = viewportRef.current;
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const padX = Math.min(84, rect.width * 0.14);
    pointerTargetXRef.current = clamp(event.clientX - rect.left, padX, rect.width - padX);
    pointerActiveRef.current = true;
  };

  const handleViewportPointerLeave = () => {
    pointerActiveRef.current = false;
  };

  const scrollToWorkflow = (index: number) => {
    const metrics = metricsRef.current;
    if (!metrics) return;
    handoffTriggeredRef.current = false;
    const targetProgress = clamp(index * SLOT_SIZE + 0.055, 0, 1);
    const targetY = metrics.sectionTop + metrics.scrollable * targetProgress;
    smoothScrollTo(targetY, { duration: 0.9 });
  };

  const resetSimulation = () => {
    if (simTimerRef.current) {
      window.clearInterval(simTimerRef.current);
      simTimerRef.current = undefined;
    }
    setSimRunning(false);
    setSimDone(false);
    setActiveStepIndex(0);
  };

  const openWorkflow = (index: number, trigger: HTMLElement) => {
    triggerRef.current = trigger;
    resetSimulation();
    setSelectedIndex(index);
  };

  const switchWorkflow = (direction: -1 | 1) => {
    if (selectedIndex === null) return;
    resetSimulation();
    setSelectedIndex((selectedIndex + direction + workflows.length) % workflows.length);
  };

  const runSimulation = () => {
    if (!selectedWorkflow || simRunning) return;
    if (simTimerRef.current) window.clearInterval(simTimerRef.current);
    const totalSteps = selectedWorkflow.steps.length;
    setSimDone(false);
    setSimRunning(true);
    setActiveStepIndex(0);

    let current = 0;
    simTimerRef.current = window.setInterval(() => {
      current += 1;
      if (current >= totalSteps) {
        window.clearInterval(simTimerRef.current);
        simTimerRef.current = undefined;
        setActiveStepIndex(totalSteps - 1);
        setSimRunning(false);
        setSimDone(true);
        return;
      }
      setActiveStepIndex(current);
    }, 520);
  };

  const openImageViewer = (image: WorkflowImage, trigger: HTMLButtonElement) => {
    imageTriggerRef.current = trigger;
    zoomedImageRef.current = image;
    setZoomedImage(image);
  };

  const closeImageViewer = () => {
    zoomedImageRef.current = null;
    setZoomedImage(null);
  };

  const portalTarget =
    typeof document !== "undefined"
      ? (sectionRef.current?.closest(".portfolio-shell") ?? document.body)
      : null;

  const activeWorkflow = workflows[hud.activeIndex] ?? workflows[0];
  const hudStatusText =
    hud.phase === "absorbed"
      ? `3/${workflows.length} ABSORBED · ENTERING SKILL TRACKER ↓`
      : hud.phase === "sucking"
        ? `PULLING 0${hud.activeIndex + 1}/0${workflows.length} INTO HORIZON`
        : `SHOWCASING 0${hud.activeIndex + 1}/0${workflows.length} · ${activeWorkflow.shortLabel.toUpperCase()}`;

  return (
    <section ref={sectionRef} id="workflows" className="workflow-showcase workflow-runway" aria-label="Workflow showcase">
      <div ref={stickyRef} className="workflow-sticky-stage">
        <div
          ref={viewportRef}
          className="workflow-converge-viewport"
          onPointerMove={handleViewportPointerMove}
          onPointerLeave={handleViewportPointerLeave}
        >
          <div className="workflow-backdrop-word" aria-hidden="true">
            <span ref={leftWordRef} className="workflow-backdrop-pair is-left">FL</span>
            <span ref={rightWordRef} className="workflow-backdrop-pair is-right">OW</span>
          </div>

          <header className="workflow-bh-hud">
            <div className="workflow-bh-hud-left">
              <span className="workflow-bh-kicker">WORKFLOWS // EVENT HORIZON</span>
              <span className={`workflow-bh-status is-${hud.phase}`}>
                <i aria-hidden="true" />
                {hudStatusText}
              </span>
            </div>
          </header>

          <div className="workflow-converge-stage">
            {workflows.map((workflow, index) => (
              <button
                ref={(el) => {
                  cardRefs.current[index] = el;
                }}
                className="workflow-folder workflow-converge-card workflow-bh-card"
                key={workflow.title}
                type="button"
                aria-haspopup="dialog"
                aria-label={`Open ${workflow.title} workflow`}
                onClick={(event) => openWorkflow(index, event.currentTarget)}
                style={{ "--workflow-index": index } as React.CSSProperties}
                data-active={index === 0 ? "true" : "false"}
              >
                <span className="workflow-folder-stack" aria-hidden="true">
                  <span className="workflow-folder-sheet workflow-folder-sheet-back">
                    <span className="workflow-folder-sheet-summary">
                      <small>WORKFLOW TYPE</small>
                      <strong>{workflow.title}</strong>
                      <em>{workflow.description}</em>
                      <span className="workflow-folder-sheet-steps">
                        {workflow.steps.map((step, stepIndex) => (
                          <span key={step.title}>
                            <b>0{stepIndex + 1}</b>
                            {step.title}
                          </span>
                        ))}
                      </span>
                    </span>
                  </span>
                  <span className="workflow-folder-sheet workflow-folder-sheet-middle">
                    <span className="workflow-folder-sheet-summary">
                      <small>WORKFLOW 0{index + 1}</small>
                      <strong>{workflow.steps.length} connected steps</strong>
                      <em>{workflow.tools.slice(0, 3).join("  ·  ")}</em>
                      <span className="workflow-folder-sheet-meta">
                        <span><b>STATUS</b> READY</span>
                        <span><b>FLOW</b> ACTIVE</span>
                      </span>
                    </span>
                  </span>
                  <span className="workflow-folder-sheet workflow-folder-sheet-front">
                    <span className="workflow-folder-grip" />
                    <span className="workflow-folder-preview-title">{workflow.vibeBadge}</span>
                    <span className="workflow-folder-preview-steps">
                      {workflow.steps.map((step, stepIndex) => (
                        <span className="workflow-folder-preview-step" key={step.title}>
                          <span>{stepIndex + 1}</span>
                          <strong>{step.title}</strong>
                          <i />
                        </span>
                      ))}
                    </span>
                  </span>
                </span>
                <span className="workflow-folder-bar">
                  <span className="workflow-folder-name">{workflow.title}</span>
                  <span className="workflow-folder-open" aria-hidden="true">
                    <MdArrowForward />
                  </span>
                </span>
              </button>
            ))}
          </div>

          {/* Canvas2D Blackhole, Accretion Disk, Curved Tractor Funnel & Abduction Glyphs */}
          <canvas
            ref={canvasRef}
            className="workflow-bh-canvas"
            aria-hidden="true"
          />

          {/* Bottom Interactive Workflow Dock */}
          <div className="workflow-bh-dock">
            <div className="workflow-deck-progress-track" aria-hidden="true">
              <div ref={progressFillRef} className="workflow-deck-progress-fill" />
            </div>
            <div className="workflow-deck-footer-meta">
              <div className="workflow-deck-tabs" role="tablist" aria-label="Jump to workflow">
                {workflows.map((workflow, index) => {
                  const state = hud.cardStates[index] ?? "queued";
                  return (
                    <button
                      key={workflow.title}
                      type="button"
                      role="tab"
                      aria-selected={state === "showcase" || state === "sucking"}
                      className={`workflow-deck-tab is-${state}`}
                      onClick={() => scrollToWorkflow(index)}
                    >
                      <span>0{index + 1}</span>
                      <small>{workflow.shortLabel}</small>
                      {state === "absorbed" && <em className="workflow-deck-tab-dot" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {renderedWorkflow && renderedIndex !== null && portalTarget && createPortal(
        <div
          className={`workflow-cards-backdrop blackhole-backdrop ${isWorkflowClosing ? "is-closing" : ""}`}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isWorkflowClosing) {
              resetSimulation();
              setSelectedIndex(null);
            }
          }}
        >
          <div
            className="workflow-cards-shell blackhole-content"
            role="dialog"
            aria-modal={zoomedImage ? undefined : true}
            aria-labelledby="workflow-burst-title"
            aria-describedby="workflow-burst-description"
            aria-hidden={zoomedImage ? true : undefined}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isWorkflowClosing) {
                resetSimulation();
                setSelectedIndex(null);
              }
            }}
          >
            <div className="workflow-cards-topbar">
              <div className="workflow-cards-switcher">
                <button
                  type="button"
                  className="workflow-burst-switch"
                  onClick={() => switchWorkflow(-1)}
                  aria-label="Previous workflow"
                >
                  <MdArrowBack aria-hidden="true" />
                </button>
                <span className="workflow-cards-counter">
                  FLOW {String(renderedIndex + 1).padStart(2, "0")} / {String(workflows.length).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  className="workflow-burst-switch"
                  onClick={() => switchWorkflow(1)}
                  aria-label="Next workflow"
                >
                  <MdArrowForward aria-hidden="true" />
                </button>
              </div>

              <button
                ref={closeButtonRef}
                className="workflow-burst-close"
                type="button"
                aria-label="Close workflow cards"
                onClick={() => {
                  resetSimulation();
                  setSelectedIndex(null);
                }}
              >
                <span>ESC</span>
                <MdClose aria-hidden="true" />
              </button>
            </div>

            <div className="workflow-cards-grid" key={renderedWorkflow.title}>
              {/* Card 01: Gen-Z Vibe / TL;DR */}
              <article
                className="workflow-burst-card workflow-burst-card--vibe"
                style={
                  {
                    "--burst-index": 0,
                    "--burst-x": "38px",
                    "--burst-y": "34px",
                    "--burst-from-rot": "-6deg",
                    "--card-tilt": "-1.1deg",
                  } as React.CSSProperties
                }
              >
                <div className="workflow-burst-card-head">
                  <span className="workflow-burst-card-num">01 // THE VIBE</span>
                  <span className="workflow-burst-pill">{renderedWorkflow.vibeBadge}</span>
                </div>
                <p className="workflow-burst-kicker">{renderedWorkflow.category}</p>
                <h2 id="workflow-burst-title">{renderedWorkflow.title}</h2>
                <p id="workflow-burst-description" className="workflow-burst-desc">
                  {renderedWorkflow.description}
                </p>
                <div className="workflow-burst-callout">
                  <MdBolt aria-hidden="true" />
                  <span>{renderedWorkflow.genzTagline}</span>
                </div>
              </article>

              {/* Card 02: How It Cooks (Interactive Steps) */}
              <article
                className="workflow-burst-card workflow-burst-card--steps"
                style={
                  {
                    "--burst-index": 1,
                    "--burst-x": "-38px",
                    "--burst-y": "34px",
                    "--burst-from-rot": "6deg",
                    "--card-tilt": "1deg",
                  } as React.CSSProperties
                }
              >
                <div className="workflow-burst-card-head">
                  <span className="workflow-burst-card-num">02 // HOW IT COOKS</span>
                  <span className="workflow-burst-pill">{renderedWorkflow.steps.length} MOVES</span>
                </div>
                <ol className="workflow-burst-steps">
                  {renderedWorkflow.steps.map((step, index) => {
                    const isActive = index === activeStepIndex;
                    const isCompleted = simDone || (simRunning && index < activeStepIndex);
                    return (
                      <li key={step.title}>
                        <button
                          type="button"
                          className={`workflow-burst-step-btn ${isActive ? "is-active" : ""} ${isCompleted ? "is-done" : ""}`}
                          onClick={() => setActiveStepIndex(index)}
                        >
                          <span className="workflow-burst-step-idx">
                            {isCompleted ? <MdCheckCircle aria-hidden="true" /> : `0${index + 1}`}
                          </span>
                          <span className="workflow-burst-step-copy">
                            <strong>{step.title}</strong>
                            <small>{step.detail}</small>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </article>

              {/* Card 03: Stack & Receipts */}
              <article
                className="workflow-burst-card workflow-burst-card--stack"
                style={
                  {
                    "--burst-index": 2,
                    "--burst-x": "38px",
                    "--burst-y": "-26px",
                    "--burst-from-rot": "5deg",
                    "--card-tilt": "0.85deg",
                  } as React.CSSProperties
                }
              >
                <div className="workflow-burst-card-head">
                  <span className="workflow-burst-card-num">03 // STACK &amp; RECEIPTS</span>
                  <span className="workflow-burst-pill">NO FLUFF</span>
                </div>

                <div className="workflow-burst-receipts">
                  {renderedWorkflow.receipts.map((item) => (
                    <div className="workflow-burst-stat" key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.value}</strong>
                    </div>
                  ))}
                </div>

                {renderedWorkflow.consentBranches && (
                  <div className="workflow-burst-branches">
                    {renderedWorkflow.consentBranches.map((branch) => (
                      <div
                        className={`workflow-burst-branch ${branch.allowed ? "is-allowed" : "is-blocked"}`}
                        key={branch.title}
                      >
                        <strong>{branch.title}</strong>
                        <p>{branch.detail}</p>
                        <small>{branch.tags}</small>
                      </div>
                    ))}
                  </div>
                )}

                <div className="workflow-burst-tools" aria-label="Workflow technologies">
                  {renderedWorkflow.tools.map((tool) => (
                    <span key={tool}>{tool}</span>
                  ))}
                </div>
              </article>

              {/* Card 04: Visual Receipts OR Live Flow Runner */}
              <article
                className="workflow-burst-card workflow-burst-card--lab"
                style={
                  {
                    "--burst-index": 3,
                    "--burst-x": "-38px",
                    "--burst-y": "-26px",
                    "--burst-from-rot": "-5deg",
                    "--card-tilt": "-1deg",
                  } as React.CSSProperties
                }
              >
                <div className="workflow-burst-card-head">
                  <span className="workflow-burst-card-num">
                    {renderedWorkflow.images ? "04 // SCREENSHOT RECEIPTS" : "04 // LIVE VIBE RUNNER"}
                  </span>
                  <span className="workflow-burst-pill">
                    {renderedWorkflow.images ? "TAP TO ZOOM" : simDone ? "SHIPPED FR 🔥" : simRunning ? "COOKING..." : "INTERACTIVE"}
                  </span>
                </div>

                {renderedWorkflow.images ? (
                  <div className="workflow-burst-gallery">
                    {renderedWorkflow.images.map((image) => (
                      <figure
                        className={`workflow-burst-shot ${image.variant === "portrait" ? "is-portrait" : ""}`}
                        key={image.src}
                      >
                        <button
                          type="button"
                          className="workflow-burst-shot-btn"
                          aria-label={`View larger image: ${image.caption}`}
                          onClick={(event) => openImageViewer(image, event.currentTarget)}
                        >
                          <img src={image.src} alt={image.alt} />
                          <span className="workflow-burst-zoom-chip" aria-hidden="true">
                            <MdZoomIn /> ZOOM
                          </span>
                        </button>
                        <figcaption>{image.caption}</figcaption>
                      </figure>
                    ))}
                  </div>
                ) : (
                  <div className="workflow-burst-runner">
                    <div className="workflow-burst-terminal">
                      <div className="workflow-burst-terminal-bar" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                        <small>flow-runner.sh</small>
                      </div>
                      <div className="workflow-burst-terminal-body">
                        <p className="is-cmd">$ run &quot;{renderedWorkflow.title.toLowerCase()}&quot;</p>
                        {renderedWorkflow.steps.map((step, idx) => {
                          const active = (simRunning || simDone) && idx === activeStepIndex;
                          const passed = simDone || (simRunning && idx < activeStepIndex);
                          return (
                            <p
                              key={step.title}
                              className={`workflow-burst-log ${active ? "is-active" : ""} ${passed ? "is-passed" : ""}`}
                            >
                              <span>{passed ? "✓" : active ? "▶" : "·"}</span>
                              <span>{step.title}</span>
                              {active && !simDone && <em>cooking…</em>}
                              {passed && <em>done</em>}
                            </p>
                          );
                        })}
                        {simDone && (
                          <p className="workflow-burst-done">
                            ✨ zero errors. straight to prod, no cap.
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="workflow-cook-btn"
                      onClick={runSimulation}
                      disabled={simRunning}
                    >
                      <MdPlayArrow aria-hidden="true" />
                      <span>{simRunning ? "Letting it cook…" : simDone ? "Run it back ↻" : "Cook this flow ⚡"}</span>
                    </button>
                  </div>
                )}
              </article>
            </div>
          </div>
        </div>,
        portalTarget,
      )}

      {renderedZoomedImage && portalTarget && createPortal(
        <div
          className={`workflow-image-viewer-backdrop blackhole-backdrop ${isImageClosing ? "is-closing" : ""}`}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isImageClosing) closeImageViewer();
          }}
        >
          <section
            className="workflow-image-viewer blackhole-content"
            role="dialog"
            aria-modal="true"
            aria-labelledby="workflow-image-viewer-caption"
          >
            <button
              ref={imageCloseButtonRef}
              className="workflow-dialog-close workflow-image-viewer-close"
              type="button"
              aria-label="Close enlarged image"
              onClick={closeImageViewer}
            >
              <MdClose aria-hidden="true" />
            </button>
            <img src={renderedZoomedImage.src} alt={renderedZoomedImage.alt} />
            <p id="workflow-image-viewer-caption">{renderedZoomedImage.caption}</p>
          </section>
        </div>,
        portalTarget,
      )}
    </section>
  );
};

export default WorkflowShowcase;
