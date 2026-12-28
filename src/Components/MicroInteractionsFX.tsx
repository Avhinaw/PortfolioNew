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

const TAPPABLE_CONTROL_SELECTOR = [
  ".intro-social-chip",
  ".intro-suit-pill",
  ".intro-status-pill",
  ".projects-nav-btn",
  ".project-box-github",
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
  ".workflow-cook-btn",
  ".workflow-burst-switch",
  ".workflow-burst-close",
  ".floating-header-layer button",
].join(", ");

const MicroInteractionsFX = () => {
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(pointer: fine)");
    if (reducedMotion.matches) return;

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

    const applySpotlight = () => {
      frameId = 0;
      const event = pendingEvent;
      pendingEvent = null;
      if (!event) return;

      const target = event.target as HTMLElement | null;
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
      const control = target?.closest<HTMLElement>(TAPPABLE_CONTROL_SELECTOR);
      if (control && !(control as HTMLButtonElement).disabled) {
        const existing = tapTimers.get(control);
        if (existing) window.clearTimeout(existing);
        control.classList.remove("is-micro-tapped");
        void control.offsetWidth;
        control.classList.add("is-micro-tapped");
        const timer = window.setTimeout(() => {
          control.classList.remove("is-micro-tapped");
          tapTimers.delete(control);
        }, 420);
        tapTimers.set(control, timer);
      }

      // Touch-friendly tap pulse when the desktop web cursor isn't active.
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
      if (frameId) window.cancelAnimationFrame(frameId);
      clearActiveSurface();
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerout", onPointerLeave);
      document.removeEventListener("pointerdown", onPointerDown);
      document.querySelectorAll(".micro-tap-pulse").forEach((el) => el.remove());
    };
  }, []);

  return null;
};

export default MicroInteractionsFX;
