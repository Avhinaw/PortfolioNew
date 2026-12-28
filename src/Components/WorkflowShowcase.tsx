import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MdArrowForward, MdClose, MdSearch } from "react-icons/md";
import { smoothScrollTo } from "../services/smoothScroll";
import clinikoSyncImage from "../assets/Cliniko-GetUpdatePatients-n8n.webp";
import consentTagsImage from "../assets/DND-tags.webp";
import typingFastGif from "../assets/gifs/typing-fast.gif";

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

const WorkflowShowcase = () => {
  const [selectedWorkflow, setSelectedWorkflow] = useState<Workflow | null>(null);
  const [zoomedImage, setZoomedImage] = useState<WorkflowImage | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const imageCloseButtonRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const imageTriggerRef = useRef<HTMLButtonElement | null>(null);
  const zoomedImageRef = useRef<WorkflowImage | null>(null);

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
    <section ref={sectionRef} className="workflow-showcase" aria-labelledby="workflow-showcase-title">
      <div className="workflow-showcase-heading">
        <div>
          <p className="workflow-showcase-kicker">SYSTEMS THAT KEEP THINGS MOVING</p>
          <h2 id="workflow-showcase-title">Workflow showcase</h2>
          <p className="workflow-showcase-intro">
            Open a folder to explore how each workflow connects its steps.
          </p>
        </div>
        <div className="workflow-showcase-meta">
          <div className="workflow-typing-badge">
            <img src={typingFastGif} alt="Cat typing fast" />
            <span>3AM AUTOMATING</span>
          </div>
          <span className="workflow-showcase-status">
            <span aria-hidden="true" />
            {workflows.length} WORKFLOWS
          </span>
        </div>
      </div>

      <div className="workflow-showcase-grid">
        {workflows.map((workflow, index) => (
          <button
            className="workflow-folder"
            key={workflow.title}
            type="button"
            aria-haspopup="dialog"
            aria-label={`Open ${workflow.category.toLowerCase()} workflow folder`}
            onClick={(event) => openWorkflow(workflow, event.currentTarget)}
            style={{ "--workflow-index": index } as React.CSSProperties}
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
            <span className="workflow-folder-name">{workflow.title}</span>
            <span className="workflow-folder-description">{workflow.description}</span>
            <span className="workflow-folder-open">
              OPEN WORKFLOW <MdArrowForward aria-hidden="true" />
            </span>
          </button>
        ))}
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
