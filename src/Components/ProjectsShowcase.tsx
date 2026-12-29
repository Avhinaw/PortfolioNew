import { useCallback, useEffect, useRef, useState } from "react";
import {
  MdOutlineArrowBackIos,
  MdOutlineArrowForwardIos,
} from "react-icons/md";
import happyCatGif from "../assets/gifs/happy-cat.gif";
import Project from "../data/Project";
import {
  getSmoothScrollY,
  isSmoothScrollActive,
  smoothScrollTo,
  subscribeSmoothScroll,
} from "../services/smoothScroll";
import ProjectBox from "./ProjectBox";

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const getDeckGeometry = (viewportWidth: number, slotWidth: number) => {
  const safeViewport = Math.max(viewportWidth, 320);
  const safeSlot = Math.max(slotWidth, 260);
  const isNarrow = safeViewport < 640;
  const step = isNarrow ? safeSlot * 1.06 : safeSlot * 1.14;
  const angleStepDeg = isNarrow ? 16 : 15;
  const angleStepRad = (angleStepDeg * Math.PI) / 180;
  const radius = step / Math.sin(angleStepRad);
  const startDelta = isNarrow ? 0.58 : 1.08;
  return { step, angleStepDeg, angleStepRad, radius, startDelta };
};

type DeckMetrics = {
  sectionTop: number;
  scrollable: number;
  step: number;
  angleStepDeg: number;
  angleStepRad: number;
  radius: number;
  startDelta: number;
  reducedMotion: boolean;
};

const ProjectsShowcase = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const progressFillRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const slotStateRef = useRef<Array<{ visible: boolean; active: boolean; interactive: boolean }>>([]);
  const metricsRef = useRef<DeckMetrics | null>(null);
  const activeIndexRef = useRef(0);
  const activeFloatRef = useRef(-1.08);
  const swipeRef = useRef<{ active: boolean; pointerId: number; startX: number; startY: number } | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);

  const total = Project.length;

  const applyScrollPosition = useCallback(
    (scrollY: number) => {
      const metrics = metricsRef.current;
      if (!metrics || total === 0) return;

      const rawProgress = (scrollY - metrics.sectionTop) / metrics.scrollable;
      const progress = clamp(rawProgress, 0, 1);

      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
      }

      const { step, angleStepDeg, angleStepRad, radius, startDelta, reducedMotion } = metrics;
      const startFloat = -startDelta;
      const endFloat = Math.max(0, total - 1);
      const activeFloat = startFloat + progress * (endFloat - startFloat);
      activeFloatRef.current = activeFloat;

      for (let index = 0; index < slotRefs.current.length; index += 1) {
        const slot = slotRefs.current[index];
        if (!slot) continue;

        const delta = index - activeFloat;
        const absDelta = Math.abs(delta);
        const isVisible = absDelta <= 3.6;

        let prevState = slotStateRef.current[index];
        if (!prevState) {
          prevState = { visible: true, active: index === 0, interactive: true };
          slotStateRef.current[index] = prevState;
        }

        if (!isVisible) {
          if (prevState.visible) {
            slot.style.opacity = "0";
            slot.style.visibility = "hidden";
            prevState.visible = false;
          }
          if (prevState.interactive) {
            slot.style.pointerEvents = "none";
            prevState.interactive = false;
          }
          if (prevState.active) {
            slot.dataset.active = "false";
            prevState.active = false;
          }
          continue;
        }

        const clampedDelta = clamp(delta, -4.2, 4.2);
        const theta = clampedDelta * angleStepRad;

        const tx = reducedMotion ? delta * step : radius * Math.sin(theta);
        const ty = reducedMotion ? 0 : radius * (1 - Math.cos(theta));
        const rot = reducedMotion ? 0 : clampedDelta * angleStepDeg;
        const scale = reducedMotion
          ? 1
          : Math.max(0.84, 1.02 - Math.min(absDelta, 2.4) * 0.065);

        const opacity =
          absDelta > 2.6 ? Math.max(0, 1 - (absDelta - 2.6) * 1.15) : 1;
        const zIndex = 30 - Math.round(absDelta * 4);
        const isInteractive = absDelta <= 1.85;
        const isActive = absDelta < 0.45;

        slot.style.transform = `translate3d(calc(-50% + ${tx.toFixed(2)}px), calc(-50% + ${ty.toFixed(2)}px), 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        slot.style.opacity = opacity.toFixed(3);
        slot.style.zIndex = String(zIndex);

        if (!prevState.visible) {
          slot.style.visibility = "visible";
          prevState.visible = true;
        }
        if (prevState.interactive !== isInteractive) {
          slot.style.pointerEvents = isInteractive ? "auto" : "none";
          prevState.interactive = isInteractive;
        }
        if (prevState.active !== isActive) {
          slot.dataset.active = isActive ? "true" : "false";
          prevState.active = isActive;
        }
      }

      const nextActive = clamp(Math.round(activeFloat), 0, total - 1);
      if (nextActive !== activeIndexRef.current) {
        activeIndexRef.current = nextActive;
        setActiveIndex(nextActive);
      }
    },
    [total],
  );

  const measureMetrics = useCallback(() => {
    const section = sectionRef.current;
    const sticky = stickyRef.current;
    const viewport = viewportRef.current;
    if (!section || !sticky || !viewport) return;

    const currentScrollY = getSmoothScrollY();
    const sectionTop = window.scrollY + section.getBoundingClientRect().top;
    const scrollable = Math.max(1, section.offsetHeight - sticky.offsetHeight);
    const firstSlot = slotRefs.current[0];
    const slotWidth = firstSlot?.offsetWidth || Math.min(viewport.clientWidth * 0.72, 380);
    const geometry = getDeckGeometry(viewport.clientWidth, slotWidth);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    metricsRef.current = {
      sectionTop,
      scrollable,
      ...geometry,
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

  const scrollToProject = (targetIndex: number) => {
    if (total <= 1) return;
    if (!metricsRef.current) measureMetrics();
    const metrics = metricsRef.current;
    if (!metrics) return;

    const startFloat = -metrics.startDelta;
    const endFloat = Math.max(0, total - 1);
    const clamped = clamp(targetIndex, 0, total - 1);
    const targetProgress = clamp((clamped - startFloat) / (endFloat - startFloat), 0, 1);
    const targetScrollY = metrics.sectionTop + targetProgress * metrics.scrollable;

    smoothScrollTo(targetScrollY, { duration: 1.0 });
  };

  const handleViewportPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    swipeRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    };
  };

  const handleViewportPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const swipe = swipeRef.current;
    swipeRef.current = null;
    if (!swipe || !swipe.active || swipe.pointerId !== event.pointerId) return;

    const dx = event.clientX - swipe.startX;
    const dy = event.clientY - swipe.startY;
    if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.25) return;

    if (dx < 0) {
      scrollToProject(activeFloatRef.current < -0.25 ? 0 : activeIndex + 1);
    } else {
      scrollToProject(activeIndex - 1);
    }
  };

  const handleViewportPointerCancel = () => {
    swipeRef.current = null;
  };

  const handleSectionKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest("input, textarea, select")) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      scrollToProject(activeFloatRef.current < -0.25 ? 0 : activeIndex + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      scrollToProject(activeIndex - 1);
    }
  };

  const formattedCurrent = String(activeIndex + 1).padStart(2, "0");
  const formattedTotal = String(total).padStart(2, "0");

  return (
    <section
      ref={sectionRef}
      id="projects"
      aria-labelledby="projects-section-title"
      className="projects-section mt-6"
      style={{ "--project-count": total } as React.CSSProperties}
      onKeyDown={handleSectionKeyDown}
    >
      <div ref={stickyRef} className="projects-sticky-stage">
        <div className="projects-section-head">
          <div>
            <div className="projects-title-row">
              <h2 id="projects-section-title">Builds &amp; experiments</h2>
              <img
                src={happyCatGif}
                alt="Happy jumping cat cheering on projects"
                className="projects-happy-cat"
              />
            </div>
          </div>

          <div className="projects-section-controls" aria-label="Project carousel controls">
            <span className="projects-count-pill">
              {formattedCurrent} / {formattedTotal} DROPS
            </span>
            <button
              type="button"
              aria-label="Previous project"
              disabled={activeIndex <= 0}
              onClick={() => scrollToProject(activeIndex - 1)}
              className="projects-nav-btn"
            >
              <MdOutlineArrowBackIos aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next project"
              disabled={activeIndex >= total - 1}
              onClick={() => scrollToProject(activeFloatRef.current < -0.25 ? 0 : activeIndex + 1)}
              className="projects-nav-btn"
            >
              <MdOutlineArrowForwardIos aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          ref={viewportRef}
          className="projects-deck-viewport"
          onPointerDown={handleViewportPointerDown}
          onPointerUp={handleViewportPointerUp}
          onPointerCancel={handleViewportPointerCancel}
        >
          <div className="projects-deck-stage">
            {Project.map((project, index) => (
              <div
                key={project.title}
                ref={(el) => {
                  slotRefs.current[index] = el;
                }}
                className="project-deck-slot"
                data-active={index === 0 ? "true" : "false"}
              >
                <ProjectBox
                  index={index}
                  total={total}
                  title={project.title}
                  desc={project.description}
                  img={project.image}
                  hoverImg={project.hoverImage}
                  github={project.github}
                  site={project.site}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="projects-deck-footer">
          <div className="projects-deck-progress-track" aria-hidden="true">
            <div ref={progressFillRef} className="projects-deck-progress-fill" />
          </div>

          <div className="projects-deck-footer-meta">
            <div className="projects-deck-dots" role="tablist" aria-label="Jump to project">
              {Project.map((project, index) => (
                <button
                  key={project.title}
                  type="button"
                  role="tab"
                  aria-selected={index === activeIndex}
                  aria-label={`Show project ${index + 1}: ${project.title}`}
                  className={`projects-deck-dot ${index === activeIndex ? "is-active" : ""} ${index < activeIndex ? "is-seen" : ""}`}
                  onClick={() => scrollToProject(index)}
                />
              ))}
            </div>

          </div>
        </div>
      </div>
    </section>
  );
};

export default ProjectsShowcase;
