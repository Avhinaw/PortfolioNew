import { useEffect } from "react";

const SPOTLIGHT_SURFACE_SELECTOR = [
  ".project-box",
  ".workflow-folder",
  ".workflow-burst-card",
  ".live-chat-burst-card",
  ".video-call-burst-card",
  ".spidey-tracker-detail",
  ".cat-council-card",
  ".hire-me-banner",
  ".portfolio-footer",
  ".hero-playground",
].join(", ");

const BUTTON_FX_SELECTOR = [
  ".intro-social-chip",
  ".intro-suit-pill",
  ".intro-status-pill",
  ".hero-dance-btn",
  ".projects-nav-btn",
  ".project-box-github",
  ".workflow-deck-tab",
  ".workflow-cook-btn",
  ".workflow-burst-switch",
  ".workflow-burst-close",
  ".spidey-formation-tab",
  ".spidey-poster-step",
  ".spidey-next-button",
  ".cat-council-pet-btn",
  ".hire-me-primary",
  ".hire-me-secondary",
  ".portfolio-footer-cta",
  ".video-call-launcher",
  ".video-call-button",
  ".video-call-topic-chip",
  ".video-call-modal-close",
  ".live-chat-starter-chip",
  ".live-chat-primary-btn",
  ".live-chat-quiet-btn",
  ".live-chat-send-btn",
  ".live-chat-close-btn",
  ".live-chat-end-btn",
  ".floating-header-layer button",
  ".app-wheel-option-icon",
  ".feature-modal-link",
  ".feature-modal-close",
  ".todo-modal-close",
  ".game-modal-close",
].join(", ");

const MATTE_SILK_COLORS = [
  "#e35d4e",
  "#3268eb",
  "#2ec489",
  "#e5ad2e",
  "#794ee6",
  "#d9468f",
  "#16a394",
];

const DEFAULT_STAMPS = ["SILK!", "FOLD!", "FLUTTER!", "SOFT!", "SWISH!"];

const rand = (min: number, max: number) => min + Math.random() * (max - min);

const seedSilkButton = (el: HTMLElement) => {
  if (el.dataset.silkSeeded === "1") return;
  el.dataset.silkSeeded = "1";

  const isRound =
    el.classList.contains("projects-nav-btn") ||
    el.classList.contains("workflow-burst-switch") ||
    el.classList.contains("app-wheel-toggle") ||
    el.classList.contains("music-side-toggle") ||
    el.classList.contains("app-wheel-option-icon");

  el.style.setProperty("--silk-dur", `${rand(3.4, 5.6).toFixed(2)}s`);
  el.style.setProperty("--silk-delay", `${(-rand(0, 5.0)).toFixed(2)}s`);
  el.style.setProperty("--silk-breeze-rx", `${rand(-5, 5).toFixed(1)}deg`);
  el.style.setProperty("--silk-breeze-ry", `${rand(-6, 6).toFixed(1)}deg`);
  el.style.setProperty("--silk-breeze-skew", `${rand(-2.2, 2.2).toFixed(2)}deg`);
  el.style.setProperty("--silk-crease-rot", `${Math.round(rand(-38, 38))}deg`);

  if (!isRound) {
    // Organic asymmetric soft silk drape corners
    const tl = Math.round(rand(12, 20));
    const tr = Math.round(rand(8, 18));
    const br = Math.round(rand(13, 22));
    const bl = Math.round(rand(9, 17));
    el.style.setProperty("--silk-radius", `${tl}px ${tr}px ${br}px ${bl}px`);
  }
};

const pickClickStamp = (control: HTMLElement): string => {
  if (control.matches(".cat-council-pet-btn, .cat-council-card")) return "BOOP!";
  if (control.matches(".workflow-cook-btn")) return "COOK!";
  if (control.matches(".spidey-next-button, .spidey-poster-step")) return "TRACK!";
  if (control.matches(".hire-me-primary, .portfolio-footer-cta")) return "SWISH!";
  if (control.matches(".project-box-github, .intro-social-chip[href]")) return "OPEN ↗";
  if (control.matches(".video-call-launcher, .video-call-button, .live-chat-primary-btn, .live-chat-send-btn")) return "PING!";
  if (control.matches(".hero-dance-btn")) return "DANCE!";
  if (control.matches("[aria-label*='Close'], .workflow-burst-close, .video-call-modal-close, .live-chat-close-btn")) return "FOLD";
  return DEFAULT_STAMPS[Math.floor(Math.random() * DEFAULT_STAMPS.length)];
};

const spawnScreenClickBurst = (x: number, y: number, control: HTMLElement) => {
  if (typeof document === "undefined" || (x <= 0 && y <= 0)) return;

  const computedBg = window.getComputedStyle(control).backgroundColor;
  const primaryColor =
    computedBg && computedBg !== "rgba(0, 0, 0, 0)" && computedBg !== "transparent"
      ? computedBg
      : MATTE_SILK_COLORS[Math.floor(Math.random() * MATTE_SILK_COLORS.length)];

  const root = document.createElement("div");
  root.className = "click-cloth-burst";
  root.style.left = `${x}px`;
  root.style.top = `${y}px`;
  root.style.setProperty("--burst-color", primaryColor);

  // 1. Soft silky ripple ring
  const ring = document.createElement("span");
  ring.className = "click-cloth-ring";
  root.appendChild(ring);

  // 2. 9 fluttering silk ribbons & soft folded petals
  const ribbonCount = 9;
  for (let i = 0; i < ribbonCount; i += 1) {
    const angle = (i / ribbonCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
    const dist = 36 + Math.random() * 44;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 8;
    const spark = document.createElement("span");
    spark.className = `click-cloth-spark ${i % 2 === 0 ? "is-ribbon" : "is-petal"}`;
    spark.style.setProperty("--sx", `${dx.toFixed(1)}px`);
    spark.style.setProperty("--sy", `${dy.toFixed(1)}px`);
    spark.style.setProperty("--srot", `${Math.round((angle * 180) / Math.PI + rand(-55, 55))}deg`);
    spark.style.setProperty("--sfold", `${Math.round(rand(45, 160))}deg`);
    spark.style.setProperty(
      "--scolor",
      i % 2 === 0 ? primaryColor : MATTE_SILK_COLORS[i % MATTE_SILK_COLORS.length],
    );
    root.appendChild(spark);
  }

  // 3. Soft silky tag pop
  const stamp = document.createElement("span");
  stamp.className = "click-cloth-stamp";
  stamp.textContent = pickClickStamp(control);
  stamp.style.setProperty("--stamp-rot", `${rand(-10, 10).toFixed(1)}deg`);
  root.appendChild(stamp);

  document.body.appendChild(root);
  window.setTimeout(() => root.remove(), 760);
};

const MicroInteractionsFX = () => {
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(pointer: fine)");
    if (reducedMotion.matches) return;

    const seedAllButtons = () => {
      document.querySelectorAll<HTMLElement>(BUTTON_FX_SELECTOR).forEach(seedSilkButton);
    };
    seedAllButtons();

    let seedRaf = 0;
    const observer = new MutationObserver(() => {
      if (seedRaf) return;
      seedRaf = window.requestAnimationFrame(() => {
        seedRaf = 0;
        seedAllButtons();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });

    let frameId = 0;
    let activeSurface: HTMLElement | null = null;
    let pendingEvent: PointerEvent | null = null;
    const tapTimers = new WeakMap<HTMLElement, number>();

    const clearActiveSurface = () => {
      if (activeSurface) {
        activeSurface.removeAttribute("data-spot-active");
        activeSurface = null;
      }
    };

    const updateButtonPointerPhysics = (button: HTMLElement, clientX: number, clientY: number) => {
      seedSilkButton(button);
      const bRect = button.getBoundingClientRect();
      if (bRect.width <= 0 || bRect.height <= 0) return;

      const pctX = ((clientX - bRect.left) / bRect.width) * 100;
      const pctY = ((clientY - bRect.top) / bRect.height) * 100;
      button.style.setProperty("--bx", `${Math.min(100, Math.max(0, pctX)).toFixed(1)}%`);
      button.style.setProperty("--by", `${Math.min(100, Math.max(0, pctY)).toFixed(1)}%`);

      // Normalized -1..1 coordinates for 3D silk fold toward cursor touch point
      const nx = ((clientX - bRect.left) / bRect.width - 0.5) * 2;
      const ny = ((clientY - bRect.top) / bRect.height - 0.5) * 2;
      button.style.setProperty("--fold-rx", `${(-ny * 13).toFixed(1)}deg`);
      button.style.setProperty("--fold-ry", `${(nx * 16).toFixed(1)}deg`);
      button.style.setProperty("--fold-skew", `${(nx * ny * 4.5).toFixed(2)}deg`);
    };

    const applySpotlight = () => {
      frameId = 0;
      const event = pendingEvent;
      pendingEvent = null;
      if (!event) return;

      const target = event.target as HTMLElement | null;

      const button = target?.closest<HTMLElement>(BUTTON_FX_SELECTOR) ?? null;
      if (button) {
        updateButtonPointerPhysics(button, event.clientX, event.clientY);
      }

      const surface = target?.closest<HTMLElement>(SPOTLIGHT_SURFACE_SELECTOR) ?? null;

      if (!surface) {
        clearActiveSurface();
        return;
      }

      if (activeSurface && activeSurface !== surface) {
        activeSurface.removeAttribute("data-spot-active");
      }
      activeSurface = surface;

      const rect = surface.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      surface.style.setProperty("--mx", `${x.toFixed(1)}px`);
      surface.style.setProperty("--my", `${y.toFixed(1)}px`);
      surface.setAttribute("data-spot-active", "true");
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!finePointer.matches) return;
      if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      pendingEvent = event;
      if (!frameId) {
        frameId = window.requestAnimationFrame(applySpotlight);
      }
    };

    const onPointerLeave = (event: PointerEvent) => {
      if (!event.relatedTarget) {
        clearActiveSurface();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      const control = target?.closest<HTMLElement>(BUTTON_FX_SELECTOR);
      if (control && !(control as HTMLButtonElement).disabled) {
        updateButtonPointerPhysics(control, event.clientX, event.clientY);

        // Fresh random fold/crumple parameters on every click
        control.style.setProperty("--click-rx", `${rand(12, 24).toFixed(1)}deg`);
        control.style.setProperty("--click-ry", `${rand(-22, 22).toFixed(1)}deg`);
        control.style.setProperty("--click-skew", `${rand(-6, 6).toFixed(1)}deg`);

        const existing = tapTimers.get(control);
        if (existing) window.clearTimeout(existing);
        control.classList.remove("is-micro-tapped");
        void control.offsetWidth;
        control.classList.add("is-micro-tapped");
        const timer = window.setTimeout(() => {
          control.classList.remove("is-micro-tapped");
          tapTimers.delete(control);
        }, 560);
        tapTimers.set(control, timer);

        spawnScreenClickBurst(event.clientX, event.clientY, control);
      }

      if (!document.documentElement.classList.contains("has-web-cursor") && event.clientX > 0 && event.clientY > 0) {
        const interactive = target?.closest("a, button, [role='button'], [role='tab']");
        if (!interactive) return;
        const pulse = document.createElement("span");
        pulse.className = "micro-tap-pulse";
        pulse.style.left = `${event.clientX}px`;
        pulse.style.top = `${event.clientY}px`;
        pulse.addEventListener("animationend", () => pulse.remove(), { once: true });
        document.body.appendChild(pulse);
      }
    };

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerout", onPointerLeave, { passive: true });
    document.addEventListener("pointerdown", onPointerDown, { passive: true });

    return () => {
      if (seedRaf) window.cancelAnimationFrame(seedRaf);
      if (frameId) window.cancelAnimationFrame(frameId);
      observer.disconnect();
      clearActiveSurface();
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerout", onPointerLeave);
      document.removeEventListener("pointerdown", onPointerDown);
      document.querySelectorAll(".micro-tap-pulse, .click-cloth-burst").forEach((el) => el.remove());
    };
  }, []);

  return null;
};

export default MicroInteractionsFX;
