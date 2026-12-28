import LocomotiveScroll from "locomotive-scroll";
import type Lenis from "lenis";

type ScrollListener = (lenis: Lenis) => void;

let locomotiveInstance: LocomotiveScroll | null = null;
let desiredPaused = false;
let isInitialized = false;
const scrollListeners = new Set<ScrollListener>();

export const initLocomotiveScroll = () => {
  if (typeof window === "undefined") return () => {};
  if (locomotiveInstance) {
    locomotiveInstance.destroy();
    locomotiveInstance = null;
  }

  isInitialized = false;

  const instance = new LocomotiveScroll({
    autoStart: false,
    lenisOptions: {
      lerp: 0.1,
      smoothWheel: true,
      wheelMultiplier: 1.0,
      touchMultiplier: 1.0,
      anchors: true,
      allowNestedScroll: true,
      prevent: (node) =>
        Boolean(
          node.closest(
            "[role='dialog'], .workflow-dialog-backdrop, .app-wheel-backdrop, .video-call-modal-backdrop, .admin-chat-messages, [data-lenis-prevent]",
          ),
        ),
    },
    scrollCallback: (lenis) => {
      scrollListeners.forEach((listener) => listener(lenis));
    },
  });

  locomotiveInstance = instance;

  const startFrameId = window.requestAnimationFrame(() => {
    isInitialized = true;
    if (locomotiveInstance !== instance) return;
    if (!desiredPaused) {
      instance.start();
    } else {
      instance.stop();
    }
  });

  return () => {
    window.cancelAnimationFrame(startFrameId);
    isInitialized = false;
    instance.destroy();
    if (locomotiveInstance === instance) {
      locomotiveInstance = null;
    }
  };
};

export const setSmoothScrollPaused = (paused: boolean) => {
  desiredPaused = paused;
  if (!locomotiveInstance || !isInitialized) return;
  if (paused) {
    locomotiveInstance.stop();
  } else {
    locomotiveInstance.start();
  }
};

export const getSmoothScrollY = () =>
  locomotiveInstance?.lenisInstance?.scroll ?? window.scrollY;

export const isSmoothScrollActive = () =>
  Boolean(locomotiveInstance?.rafPlaying);

export const resizeLocomotiveScroll = () => {
  locomotiveInstance?.resize();
};

export const subscribeSmoothScroll = (listener: ScrollListener) => {
  scrollListeners.add(listener);
  return () => {
    scrollListeners.delete(listener);
  };
};

export const smoothScrollTo = (
  target: number | HTMLElement | string,
  options?: { duration?: number; immediate?: boolean; offset?: number },
) => {
  if (locomotiveInstance?.lenisInstance) {
    locomotiveInstance.scrollTo(target, {
      duration: options?.duration ?? 1.05,
      immediate: options?.immediate,
      offset: options?.offset,
    });
    return;
  }

  if (typeof target === "number") {
    window.scrollTo({
      top: target,
      behavior: options?.immediate ? "auto" : "smooth",
    });
    return;
  }

  const element =
    typeof target === "string"
      ? document.querySelector<HTMLElement>(target)
      : target;
  element?.scrollIntoView({
    behavior: options?.immediate ? "auto" : "smooth",
    block: "start",
  });
};
