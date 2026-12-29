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
  subscribeSmoothScroll,
} from "../services/smoothScroll";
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
  title: string;
  description: string;
  genzTagline: string;
  tools: string[];
  receipts: WorkflowReceipt[];
  steps: Array<{ title: string; detail: string }>;
  images?: WorkflowImage[];
  consentBranches?: Array<{ title: string; detail: string; tags: string; allowed: boolean }>;
};

const workflows: Workflow[] = [
  {
    category: "CI/CD // NO MANUAL L'S",
    vibeBadge: "AFK COMPILER ⚡",
    title: "Auto-Cooking Android APKs",
    description: "User clicks one button, Docker + GitHub Actions lock in and compile the whole React Native APK while we touch grass.",
    genzTagline: "Zero manual Gradle pain. Trigger, cook, drop the APK link.",
    tools: ["GitHub Actions", "Docker", "Android SDK", "Gradle"],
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
    title: "Idea to Full Trip Plan",
    description: "Spill chaotic destination vibes and dates — the AI flow shapes them into a clean, explore-ready itinerary in seconds.",
    genzTagline: "From 'we should go somewhere' to an actual locked-in itinerary.",
    tools: ["React", "AI", "Travel Data"],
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
    title: "Patient Sync & Consent Flow",
    description: "Scheduled n8n cron grabs Cliniko patients, deletes the clones, stacks clinic + appointment lore, and keeps marketing DND strictly legal.",
    genzTagline: "Deduplicated contacts, enriched lore, and respectful DND routing.",
    tools: ["Cliniko", "n8n", "GoHighLevel", "Email DND", "SMS DND"],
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

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type StackSlotPose = {
  x: number;
  y: number;
  scale: number;
  z: number;
};

type WorkflowMetrics = {
  sectionTop: number;
  scrollable: number;
  viewportWidth: number;
  cardWidth: number;
  reducedMotion: boolean;
};

const WorkflowShowcase = () => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [zoomedImage, setZoomedImage] = useState<WorkflowImage | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [simRunning, setSimRunning] = useState(false);
  const [simDone, setSimDone] = useState(false);

  const { renderedValue: renderedIndex, isClosing: isWorkflowClosing } = useBlackholeValue(selectedIndex);
  const { renderedValue: renderedZoomedImage, isClosing: isImageClosing } = useBlackholeValue(zoomedImage);

  const selectedWorkflow = selectedIndex !== null ? workflows[selectedIndex] : null;
  const renderedWorkflow = renderedIndex !== null ? workflows[renderedIndex] : null;
  const simTimerRef = useRef<number | undefined>(undefined);

  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const leftWordRef = useRef<HTMLSpanElement>(null);
  const rightWordRef = useRef<HTMLSpanElement>(null);
  const metricsRef = useRef<WorkflowMetrics | null>(null);

  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const imageCloseButtonRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const imageTriggerRef = useRef<HTMLButtonElement | null>(null);
  const zoomedImageRef = useRef<WorkflowImage | null>(null);

  const applyScrollPosition = useCallback((scrollY: number) => {
    const metrics = metricsRef.current;
    if (!metrics) return;

    const rawProgress = (scrollY - metrics.sectionTop) / metrics.scrollable;
    const progress = clamp(rawProgress, 0, 1);

    const { viewportWidth, cardWidth, reducedMotion } = metrics;
    const spreadX = clamp(viewportWidth * 0.28, 86, 355);
    const peelX = clamp(cardWidth * 0.42, 76, 155);
    const wordOffsetClose = clamp(cardWidth * 0.22, 34, 78);
    const wordOffsetOpen = clamp(cardWidth * 0.62 + 32, 130, 290);

    // Phase 1 (0 -> 0.48): Spread constellation converges into centered stack
    const convergeT = reducedMotion ? 1 : easeInOutCubic(clamp(progress / 0.48, 0, 1));

    const spreadPoses: StackSlotPose[] = [
      { x: -spreadX, y: -16, scale: 0.84, z: 16 },
      { x: 0, y: 0, scale: 1.0, z: 30 },
      { x: spreadX, y: 20, scale: 0.86, z: 20 },
    ];

    const stackCard1Front: StackSlotPose[] = [
      { x: 0, y: 15, scale: 0.94, z: 20 },
      { x: 0, y: 0, scale: 1.0, z: 30 },
      { x: 0, y: -15, scale: 0.9, z: 10 },
    ];

    const stackCard2Front: StackSlotPose[] = [
      { x: 0, y: -15, scale: 0.9, z: 10 },
      { x: 0, y: 15, scale: 0.94, z: 20 },
      { x: 0, y: 0, scale: 1.0, z: 30 },
    ];

    const stackCard0Front: StackSlotPose[] = [
      { x: 0, y: 0, scale: 1.0, z: 30 },
      { x: 0, y: -15, scale: 0.9, z: 10 },
      { x: 0, y: 15, scale: 0.94, z: 20 },
    ];

    let poses: StackSlotPose[];
    let nextActive = 1;

    if (progress <= 0.54) {
      poses = spreadPoses.map((startPose, idx) => ({
        x: lerp(startPose.x, stackCard1Front[idx].x, convergeT),
        y: lerp(startPose.y, stackCard1Front[idx].y, convergeT),
        scale: lerp(startPose.scale, stackCard1Front[idx].scale, convergeT),
        z: convergeT > 0.5 ? stackCard1Front[idx].z : startPose.z,
      }));
      nextActive = 1;
    } else if (progress <= 0.77) {
      const t = easeInOutCubic(clamp((progress - 0.54) / 0.23, 0, 1));
      const arc = Math.sin(Math.PI * t);
      poses = stackCard1Front.map((fromPose, idx) => {
        const toPose = stackCard2Front[idx];
        const peelOffset = idx === 2 ? arc * peelX : idx === 1 ? -arc * peelX * 0.38 : 0;
        return {
          x: lerp(fromPose.x, toPose.x, t) + peelOffset,
          y: lerp(fromPose.y, toPose.y, t),
          scale: lerp(fromPose.scale, toPose.scale, t),
          z: t >= 0.48 ? toPose.z : fromPose.z,
        };
      });
      nextActive = t >= 0.48 ? 2 : 1;
    } else {
      const t = easeInOutCubic(clamp((progress - 0.77) / 0.23, 0, 1));
      const arc = Math.sin(Math.PI * t);
      poses = stackCard2Front.map((fromPose, idx) => {
        const toPose = stackCard0Front[idx];
        const peelOffset = idx === 0 ? -arc * peelX : idx === 2 ? arc * peelX * 0.38 : 0;
        return {
          x: lerp(fromPose.x, toPose.x, t) + peelOffset,
          y: lerp(fromPose.y, toPose.y, t),
          scale: lerp(fromPose.scale, toPose.scale, t),
          z: t >= 0.48 ? toPose.z : fromPose.z,
        };
      });
      nextActive = t >= 0.48 ? 0 : 2;
    }

    for (let i = 0; i < cardRefs.current.length; i += 1) {
      const card = cardRefs.current[i];
      const pose = poses[i];
      if (!card || !pose) continue;

      card.style.transform = `translate3d(calc(-50% + ${pose.x.toFixed(2)}px), calc(-50% + ${pose.y.toFixed(2)}px), 0) scale(${pose.scale.toFixed(3)})`;
      card.style.zIndex = String(pose.z);
      card.dataset.active = i === nextActive ? "true" : "false";
      card.dataset.stacked = convergeT > 0.72 ? "true" : "false";
    }

    const wordX = lerp(wordOffsetClose, wordOffsetOpen, convergeT);
    const wordScale = lerp(0.86, 1.08, convergeT);
    const wordOpacity = lerp(0.24, 0.78, convergeT);

    if (leftWordRef.current) {
      leftWordRef.current.style.transform = `translate3d(${(-wordX).toFixed(2)}px, 0, 0) scale(${wordScale.toFixed(3)})`;
      leftWordRef.current.style.opacity = wordOpacity.toFixed(3);
    }
    if (rightWordRef.current) {
      rightWordRef.current.style.transform = `translate3d(${wordX.toFixed(2)}px, 0, 0) scale(${wordScale.toFixed(3)})`;
      rightWordRef.current.style.opacity = wordOpacity.toFixed(3);
    }
  }, []);

  const measureMetrics = useCallback(() => {
    const section = sectionRef.current;
    const sticky = stickyRef.current;
    const viewport = viewportRef.current;
    if (!section || !sticky || !viewport) return;

    const currentScrollY = getSmoothScrollY();
    const sectionTop = window.scrollY + section.getBoundingClientRect().top;
    const scrollable = Math.max(1, section.offsetHeight - sticky.offsetHeight);
    const firstCard = cardRefs.current[0];
    const cardWidth = firstCard?.offsetWidth || Math.min(viewport.clientWidth * 0.72, 320);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    metricsRef.current = {
      sectionTop,
      scrollable,
      viewportWidth: viewport.clientWidth,
      cardWidth,
      reducedMotion,
    };

    applyScrollPosition(currentScrollY);
  }, [applyScrollPosition]);

  useEffect(() => {
    let rafId = 0;

    const scheduleMeasure = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        measureMetrics();
      });
    };

    const handleNativeScroll = () => {
      if (isSmoothScrollActive()) return;
      applyScrollPosition(window.scrollY);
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
      applyScrollPosition(lenis.scroll);
    });

    window.addEventListener("scroll", handleNativeScroll, { passive: true });
    window.addEventListener("resize", scheduleMeasure, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      unsubscribeSmooth();
      resizeObserver?.disconnect();
      window.removeEventListener("scroll", handleNativeScroll);
      window.removeEventListener("resize", scheduleMeasure);
    };
  }, [applyScrollPosition, measureMetrics]);

  const isWorkflowOpen = selectedWorkflow !== null;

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

  return (
    <section ref={sectionRef} id="workflows" className="workflow-showcase workflow-runway" aria-label="Workflow showcase">
      <div ref={stickyRef} className="workflow-sticky-stage">
        <div ref={viewportRef} className="workflow-converge-viewport">
          <div className="workflow-backdrop-word" aria-hidden="true">
            <span ref={leftWordRef} className="workflow-backdrop-pair is-left">FL</span>
            <span ref={rightWordRef} className="workflow-backdrop-pair is-right">OW</span>
          </div>

          <div className="workflow-converge-stage">
            {workflows.map((workflow, index) => (
              <button
                ref={(el) => {
                  cardRefs.current[index] = el;
                }}
                className="workflow-folder workflow-converge-card"
                key={workflow.title}
                type="button"
                aria-haspopup="dialog"
                aria-label={`Open ${workflow.category.toLowerCase()} workflow folder`}
                onClick={(event) => openWorkflow(index, event.currentTarget)}
                style={{ "--workflow-index": index } as React.CSSProperties}
                data-active={index === 1 ? "true" : "false"}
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
                    <span className="workflow-folder-preview-title">Workflow preview</span>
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
