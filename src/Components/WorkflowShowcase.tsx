import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MdArrowForward, MdClose, MdSearch } from "react-icons/md";
import {
  getSmoothScrollY,
  isSmoothScrollActive,
  smoothScrollTo,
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

type Workflow = {
  category: string;
  title: string;
  description: string;
  tools: string[];
  steps: Array<{ title: string; detail: string }>;
  images?: WorkflowImage[];
  consentBranches?: Array<{ title: string; detail: string; tags: string; allowed: boolean }>;
};

const workflows: Workflow[] = [
  {
    category: "APK Build Automation",
    title: "Implemented CI/CD Pipeline for Android APK Build Automation",
    description: "This workflow automates the process of building Android APKs using GitHub Actions, Docker, and the Android SDK. It streamlines the build process, ensuring that APKs are compiled and deployed efficiently.",
    tools: ["GitHub Actions", "Docker", "Android SDK", "Gradle"],
    steps: [
      { title: "Trigger", detail: "A User submits request for apk build via site" },
      { title: "Compile", detail: "Started react-native build process" },
      { title: "Deploy", detail: "Deploy the built APK to the target platform" },
      { title: "Notify and Download", detail: "Send notification to user with download link" },
    ],
  },
  {
    category: "AI PRODUCT FLOW",
    title: "From idea to itinerary",
    description: "Turn a few trip preferences into a useful travel plan.",
    tools: ["React", "AI", "Travel data"],
    steps: [
      { title: "Collect", detail: "Destination, dates, and interests" },
      { title: "Generate", detail: "Shape preferences into a trip plan" },
      { title: "Present", detail: "Show a plan ready to explore" },
    ],
  },
  {
    category: "CLINIKO + GOHIGHLEVEL",
    title: "Patient sync & consent routing",
    description: "Scheduled Cliniko patient updates are deduplicated and enriched before GoHighLevel contacts are created or updated, with consent handled by a separate tag workflow.",
    tools: ["Cliniko", "n8n", "GoHighLevel", "Email DND", "SMS DND"],
    steps: [
      { title: "Schedule & fetch updates", detail: "A schedule trigger runs two Cliniko patient queries, then splits their results for processing." },
      { title: "Merge & deduplicate", detail: "Append both result sets, remove duplicate patients, and prepare a consistent patient record." },
      { title: "Enrich patient details", detail: "Add clinic and latest-practitioner details, then count completed appointments and capture the last-seen location." },
      { title: "Match & sync contacts", detail: "Filter patients without a GoHighLevel identifier, then create or update the matching contact." },
    ],
    consentBranches: [
      {
        title: "Email marketing consent given",
        detail: "Allow marketing email by turning off Email DND. Change SMS DND only when separate SMS consent allows it.",
        tags: "Add: accepted_email_marketing · Remove: email opt-out · Check SMS consent separately",
        allowed: true,
      },
      {
        title: "Email marketing consent not given",
        detail: "Turn on Email DND and do not send marketing email. Keep SMS DND on unless separately subscribed.",
        tags: "Add: email opt-out · Remove: accepted_email_marketing · Check SMS consent separately",
        allowed: false,
      },
    ],
    images: [
      {
        src: clinikoSyncImage,
        alt: "Scheduled n8n workflow fetching Cliniko patient records, merging and deduplicating results, enriching them with clinic, practitioner and appointment data, then creating or updating GoHighLevel contacts.",
        caption: "Scheduled Cliniko sync with deduplication, patient enrichment and GoHighLevel contact updates",
        variant: "wide",
      },
      {
        src: consentTagsImage,
        alt: "GoHighLevel automation checking email marketing consent and adding or removing tags based on the consent value.",
        caption: "GoHighLevel consent check and tag updates",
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
  const [selectedWorkflow, setSelectedWorkflow] = useState<Workflow | null>(null);
  const [zoomedImage, setZoomedImage] = useState<WorkflowImage | null>(null);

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

  useEffect(() => {
    if (!selectedWorkflow) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (zoomedImageRef.current) {
        zoomedImageRef.current = null;
        setZoomedImage(null);
      } else {
        setSelectedWorkflow(null);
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
  }, [selectedWorkflow]);

  useEffect(() => {
    if (!zoomedImage) return;
    imageCloseButtonRef.current?.focus();
    return () => imageTriggerRef.current?.focus();
  }, [zoomedImage]);

  const openWorkflow = (workflow: Workflow, trigger: HTMLElement) => {
    triggerRef.current = trigger;
    setSelectedWorkflow(workflow);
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

  const scrollToSection = (sectionId: string) => {
    smoothScrollTo(`#${sectionId}`, { duration: 1.05 });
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
                onClick={(event) => openWorkflow(workflow, event.currentTarget)}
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

      {selectedWorkflow && portalTarget && createPortal(
        <div
          className="workflow-dialog-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedWorkflow(null);
          }}
        >
          <section
            className="workflow-dialog"
            role="dialog"
            aria-modal={zoomedImage ? undefined : true}
            aria-labelledby="workflow-dialog-title"
            aria-describedby="workflow-dialog-description"
            aria-hidden={zoomedImage ? true : undefined}
          >
            <div className="workflow-dialog-commandbar">
              <div className="workflow-dialog-command-path">
                <MdSearch aria-hidden="true" />
                <span>WORKFLOW CONSOLE</span>
                <span className="workflow-dialog-command-divider" aria-hidden="true">/</span>
                <strong>{selectedWorkflow.category}</strong>
              </div>
              <span className="workflow-dialog-escape"><kbd>ESC</kbd> CLOSE</span>
            </div>

            <nav className="workflow-dialog-nav" aria-label="Workflow sections">
              <button type="button" onClick={() => scrollToSection("workflow-dialog-sequence")}>
                <span>01</span> Sequence
              </button>
              {selectedWorkflow.consentBranches && (
                <button type="button" onClick={() => scrollToSection("workflow-dialog-consent")}>
                  <span>02</span> Consent
                </button>
              )}
              {selectedWorkflow.images && (
                <button type="button" onClick={() => scrollToSection("workflow-dialog-illustrations")}>
                  <span>{selectedWorkflow.consentBranches ? "03" : "02"}</span> Illustrations
                </button>
              )}
              <button type="button" onClick={() => scrollToSection("workflow-dialog-tools")}>
                <span>{selectedWorkflow.images ? "04" : selectedWorkflow.consentBranches ? "03" : "02"}</span> Tools
              </button>
            </nav>

            <div className="workflow-dialog-header">
              <div>
                <p className="workflow-showcase-kicker">ACTIVE WORKFLOW</p>
                <h2 id="workflow-dialog-title">{selectedWorkflow.title}</h2>
                <p id="workflow-dialog-description">{selectedWorkflow.description}</p>
              </div>
              <button
                ref={closeButtonRef}
                className="workflow-dialog-close"
                type="button"
                aria-label="Close workflow"
                onClick={() => setSelectedWorkflow(null)}
              >
                <MdClose aria-hidden="true" />
              </button>
            </div>

            <div className="workflow-dialog-flow" id="workflow-dialog-sequence">
              <p className="workflow-dialog-label">WORKFLOW SEQUENCE</p>
              <ol className="workflow-steps">
                {selectedWorkflow.steps.map((step, index) => (
                  <li
                    className="workflow-step"
                    key={step.title}
                    style={{ "--step-index": index } as React.CSSProperties}
                  >
                    <span className="workflow-step-marker" aria-hidden="true">{index + 1}</span>
                    <span className="workflow-step-copy">
                      <strong>{step.title}</strong>
                      <small>{step.detail}</small>
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            {selectedWorkflow.consentBranches && (
              <div className="workflow-consent" id="workflow-dialog-consent">
                <p className="workflow-dialog-label">CONSENT-BASED ROUTING</p>
                <div className="workflow-consent-grid">
                  {selectedWorkflow.consentBranches.map((branch) => (
                    <article
                      className={`workflow-consent-branch ${branch.allowed ? "is-allowed" : "is-blocked"}`}
                      key={branch.title}
                    >
                      <strong>{branch.title}</strong>
                      <p>{branch.detail}</p>
                      <small>{branch.tags}</small>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {selectedWorkflow.images && (
              <div className="workflow-dialog-illustrations" id="workflow-dialog-illustrations">
                <p className="workflow-dialog-label">WORKFLOW ILLUSTRATIONS</p>
                <div className="workflow-illustration-grid">
                  {selectedWorkflow.images.map((image) => (
                    <figure
                      className={`workflow-illustration ${image.variant === "wide" ? "is-wide" : "is-portrait"}`}
                      key={image.src}
                    >
                      <button
                        className="workflow-illustration-trigger"
                        type="button"
                        aria-label={`View larger image: ${image.caption}`}
                        onClick={(event) => openImageViewer(image, event.currentTarget)}
                      >
                        <img src={image.src} alt={image.alt} />
                      </button>
                      <figcaption>{image.caption}</figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            )}

            <div className="workflow-dialog-tools" id="workflow-dialog-tools">
              <p className="workflow-dialog-label">TOOLS IN THE FLOW</p>
              <div className="workflow-tools" aria-label="Workflow technologies">
                {selectedWorkflow.tools.map((tool) => <span key={tool}>{tool}</span>)}
              </div>
            </div>
          </section>
        </div>,
        portalTarget,
      )}

      {zoomedImage && portalTarget && createPortal(
        <div
          className="workflow-image-viewer-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeImageViewer();
          }}
        >
          <section
            className="workflow-image-viewer"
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
            <img src={zoomedImage.src} alt={zoomedImage.alt} />
            <p id="workflow-image-viewer-caption">{zoomedImage.caption}</p>
          </section>
        </div>,
        portalTarget,
      )}
    </section>
  );
};

export default WorkflowShowcase;
