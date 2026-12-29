import { useCallback, useEffect, useId, useRef } from "react";
import { MdArrowOutward } from "react-icons/md";
import { FaGithub } from "react-icons/fa6";

type ProjectBoxProps = {
  index: number;
  total: number;
  title: string;
  desc: string;
  img: string;
  hoverImg?: string;
  github: string;
  site: string;
};

type SplashPoint = {
  angle: number;
  baseR: number;
  amp: number;
  freq: number;
  phase: number;
  wobbleAmp: number;
};

type SplashDroplet = {
  angle: number;
  dist: number;
  r: number;
  phase: number;
  drift: number;
};

type SplashPinhole = {
  angle: number;
  dist: number;
  r: number;
};

type WakeDropConfig = {
  follow: number;
  baseR: number;
  angleOffset: number;
  orbitDist: number;
  speed: number;
};

type RandomSplashPattern = {
  points: SplashPoint[];
  droplets: SplashDroplet[];
  pinholes: SplashPinhole[];
  wakeDrops: WakeDropConfig[];
  baseAngle: number;
  aspectX: number;
  aspectY: number;
};

const WAKE_DROP_COUNT = 6;
const randRange = (min: number, max: number) => min + Math.random() * (max - min);

const createRandomSplashPattern = (): RandomSplashPattern => {
  const count = Math.floor(randRange(18, 28));
  const step = (Math.PI * 2) / count;
  const points: SplashPoint[] = [];

  for (let i = 0; i < count; i += 1) {
    const jitter = randRange(-step * 0.32, step * 0.32);
    const angle = i * step + jitter;
    const roll = Math.random();
    let baseR: number;
    if (roll < 0.28) {
      // Deep concave inlet
      baseR = randRange(36, 56);
    } else if (roll < 0.62) {
      // Long paint finger / splash arm
      baseR = randRange(78, 106);
    } else {
      // Mid organic lobe
      baseR = randRange(56, 80);
    }

    points.push({
      angle,
      baseR,
      amp: randRange(9, 24),
      freq: randRange(1.2, 3.4),
      phase: randRange(0, Math.PI * 2),
      wobbleAmp: randRange(0.04, 0.15),
    });
  }

  const dropletCount = Math.floor(randRange(5, 10));
  const droplets: SplashDroplet[] = Array.from({ length: dropletCount }, () => ({
    angle: randRange(0, Math.PI * 2),
    dist: randRange(84, 126),
    r: randRange(2.4, 7.2),
    phase: randRange(0, Math.PI * 2),
    drift: randRange(5, 13),
  }));

  const pinholeCount = Math.floor(randRange(1, 5));
  const pinholes: SplashPinhole[] = Array.from({ length: pinholeCount }, () => ({
    angle: randRange(0, Math.PI * 2),
    dist: randRange(26, 58),
    r: randRange(2.0, 4.4),
  }));

  const wakeDrops: WakeDropConfig[] = Array.from({ length: WAKE_DROP_COUNT }, () => ({
    follow: randRange(0.055, 0.16),
    baseR: randRange(7.5, 19),
    angleOffset: randRange(0, Math.PI * 2),
    orbitDist: randRange(18, 44),
    speed: randRange(0.6, 1.5),
  }));

  return {
    points,
    droplets,
    pinholes,
    wakeDrops,
    baseAngle: randRange(0, 360),
    aspectX: randRange(0.86, 1.16),
    aspectY: randRange(0.86, 1.16),
  };
};

const circleSubpath = (cx: number, cy: number, r: number) =>
  `M ${(cx - r).toFixed(1)} ${cy.toFixed(1)} a ${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(r * 2).toFixed(1)} 0 a ${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-r * 2).toFixed(1)} 0`;

const buildDynamicSplashPath = (
  pattern: RandomSplashPattern,
  time: number,
  vx: number,
  vy: number,
) => {
  const { points, droplets, pinholes } = pattern;
  const n = points.length;
  const coords = new Array<{ x: number; y: number }>(n);

  for (let i = 0; i < n; i += 1) {
    const pt = points[i];
    const theta = pt.angle + Math.sin(time * 0.9 + pt.phase) * pt.wobbleAmp;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const velBias = Math.max(-18, Math.min(24, (cos * vx + sin * vy) * 1.15));
    const r = Math.max(
      26,
      pt.baseR + Math.sin(time * pt.freq + pt.phase) * pt.amp + velBias,
    );
    coords[i] = { x: cos * r, y: sin * r };
  }

  const tension = 0.22;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;

  for (let i = 0; i < n; i += 1) {
    const p0 = coords[(i - 1 + n) % n];
    const p1 = coords[i];
    const p2 = coords[(i + 1) % n];
    const p3 = coords[(i + 2) % n];

    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  d += " Z";

  for (let i = 0; i < droplets.length; i += 1) {
    const drop = droplets[i];
    const dist = drop.dist + Math.sin(time * 1.7 + drop.phase) * drop.drift;
    const dropAngle = drop.angle + Math.sin(time * 0.9 + drop.phase) * 0.14;
    const cx = Math.cos(dropAngle) * dist - vx * 0.85;
    const cy = Math.sin(dropAngle) * dist - vy * 0.85;
    d += ` ${circleSubpath(cx, cy, drop.r)}`;
  }

  for (let i = 0; i < pinholes.length; i += 1) {
    const hole = pinholes[i];
    const cx = Math.cos(hole.angle) * hole.dist;
    const cy = Math.sin(hole.angle) * hole.dist;
    d += ` ${circleSubpath(cx, cy, hole.r)}`;
  }

  return d;
};

const ProjectBox = ({
  index,
  total,
  title,
  desc,
  img,
  hoverImg,
  github,
  site,
}: ProjectBoxProps) => {
  const formattedIndex = String(index + 1).padStart(2, "0");
  const formattedTotal = String(total).padStart(2, "0");
  const rawId = useId();
  const safeId = rawId.replace(/:/g, "");
  const maskId = `project-splash-mask-${safeId}`;
  const gooId = `project-splash-goo-${safeId}`;

  const mediaRef = useRef<HTMLDivElement>(null);
  const splashPathRef = useRef<SVGPathElement>(null);
  const coreBlobRef = useRef<SVGCircleElement>(null);
  const wakeDropRefs = useRef<Array<SVGCircleElement | null>>([]);
  const splashStateRef = useRef({
    active: false,
    rafId: 0,
    targetX: 0,
    targetY: 0,
    currX: 0,
    currY: 0,
    scale: 0,
    baseRadius: 115,
    phase: Math.random() * Math.PI * 2,
    pattern: createRandomSplashPattern(),
    drops: Array.from({ length: WAKE_DROP_COUNT }, () => ({ x: 0, y: 0 })),
  });

  const renderSplashFrame = useCallback(() => {
    const state = splashStateRef.current;
    state.rafId = 0;

    const targetScale = state.active ? 1 : 0;
    const scaleSpeed = state.active ? 0.15 : 0.18;
    state.scale += (targetScale - state.scale) * scaleSpeed;

    const prevX = state.currX;
    const prevY = state.currY;
    state.currX += (state.targetX - state.currX) * 0.22;
    state.currY += (state.targetY - state.currY) * 0.22;

    const vx = state.currX - prevX;
    const vy = state.currY - prevY;
    state.phase += 0.042;

    const { pattern } = state;
    const wobble = Math.sin(state.phase * 0.85) * 8 + Math.max(-15, Math.min(15, vx * 0.75));
    const currentAngle = pattern.baseAngle + wobble;
    const breathX = 1 + Math.sin(state.phase * 0.95) * 0.07;
    const breathY = 1 + Math.cos(state.phase * 0.82) * 0.07;
    const sx = (state.baseRadius / 100) * state.scale * pattern.aspectX * breathX;
    const sy = (state.baseRadius / 100) * state.scale * pattern.aspectY * breathY;

    if (splashPathRef.current) {
      splashPathRef.current.setAttribute(
        "d",
        buildDynamicSplashPath(pattern, state.phase, vx, vy),
      );
      splashPathRef.current.setAttribute(
        "transform",
        `translate(${state.currX.toFixed(2)} ${state.currY.toFixed(2)}) rotate(${currentAngle.toFixed(2)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)})`,
      );
    }

    if (coreBlobRef.current) {
      coreBlobRef.current.setAttribute("cx", state.currX.toFixed(2));
      coreBlobRef.current.setAttribute("cy", state.currY.toFixed(2));
      coreBlobRef.current.setAttribute("r", (state.baseRadius * 0.42 * state.scale).toFixed(2));
    }

    pattern.wakeDrops.forEach((cfg, dropIdx) => {
      const drop = state.drops[dropIdx];
      const orbitAngle = state.phase * cfg.speed + cfg.angleOffset;
      const goalX = state.currX + Math.cos(orbitAngle) * cfg.orbitDist * state.scale - vx * 1.5;
      const goalY = state.currY + Math.sin(orbitAngle) * cfg.orbitDist * state.scale - vy * 1.5;
      drop.x += (goalX - drop.x) * cfg.follow;
      drop.y += (goalY - drop.y) * cfg.follow;

      const el = wakeDropRefs.current[dropIdx];
      if (el) {
        el.setAttribute("cx", drop.x.toFixed(2));
        el.setAttribute("cy", drop.y.toFixed(2));
        el.setAttribute("r", (((cfg.baseR * state.baseRadius) / 115) * state.scale).toFixed(2));
      }
    });

    const isSettledClosed = !state.active && state.scale < 0.004;
    if (isSettledClosed) {
      state.scale = 0;
      if (splashPathRef.current) {
        splashPathRef.current.setAttribute("transform", "translate(0 0) scale(0)");
      }
      if (coreBlobRef.current) {
        coreBlobRef.current.setAttribute("r", "0");
      }
      wakeDropRefs.current.forEach((el) => el?.setAttribute("r", "0"));
      return;
    }

    state.rafId = window.requestAnimationFrame(renderSplashFrame);
  }, []);

  const ensureLoopRunning = useCallback(() => {
    const state = splashStateRef.current;
    if (!state.rafId) {
      state.rafId = window.requestAnimationFrame(renderSplashFrame);
    }
  }, [renderSplashFrame]);

  useEffect(() => {
    const splashState = splashStateRef.current;
    return () => {
      if (splashState.rafId) {
        window.cancelAnimationFrame(splashState.rafId);
        splashState.rafId = 0;
      }
    };
  }, []);

  const updatePointerTarget = (clientX: number, clientY: number, snapIfClosed = false) => {
    const media = mediaRef.current;
    if (!media) return;
    const rect = media.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
    const state = splashStateRef.current;
    state.baseRadius = Math.max(92, Math.min(148, Math.min(rect.width, rect.height) * 0.44));
    state.targetX = x;
    state.targetY = y;

    if (snapIfClosed && state.scale < 0.06) {
      state.pattern = createRandomSplashPattern();
      state.phase = Math.random() * Math.PI * 2;
      state.currX = x;
      state.currY = y;
      state.drops.forEach((drop) => {
        drop.x = x;
        drop.y = y;
      });
    }
  };

  const handleMediaPointerEnter = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!hoverImg) return;
    updatePointerTarget(event.clientX, event.clientY, true);
    splashStateRef.current.active = true;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      splashStateRef.current.scale = 1;
      renderSplashFrame();
      return;
    }

    ensureLoopRunning();
  };

  const handleMediaPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!hoverImg) return;
    updatePointerTarget(event.clientX, event.clientY, false);
    if (!splashStateRef.current.active) {
      splashStateRef.current.active = true;
    }
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ensureLoopRunning();
    }
  };

  const handleMediaPointerLeave = () => {
    if (!hoverImg) return;
    splashStateRef.current.active = false;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      splashStateRef.current.scale = 0;
      renderSplashFrame();
      return;
    }
    ensureLoopRunning();
  };

  const handleLinkFocus = (event: React.FocusEvent<HTMLAnchorElement>) => {
    if (!hoverImg || !event.currentTarget.matches(":focus-visible")) return;
    const media = mediaRef.current;
    if (!media) return;
    const rect = media.getBoundingClientRect();
    const cx = rect.width * 0.5;
    const cy = rect.height * 0.48;
    const state = splashStateRef.current;
    state.pattern = createRandomSplashPattern();
    state.phase = Math.random() * Math.PI * 2;
    state.baseRadius = Math.max(92, Math.min(148, Math.min(rect.width, rect.height) * 0.44));
    state.targetX = cx;
    state.targetY = cy;
    state.currX = cx;
    state.currY = cy;
    state.drops.forEach((drop) => {
      drop.x = cx;
      drop.y = cy;
    });
    state.active = true;
    ensureLoopRunning();
  };

  const handleLinkBlur = () => {
    if (!hoverImg) return;
    splashStateRef.current.active = false;
    ensureLoopRunning();
  };

  return (
    <article
      className="project-box relative w-full"
      style={{ "--card-index": index } as React.CSSProperties}
    >
      <a
        href={site}
        target="_blank"
        rel="noopener noreferrer"
        className="group project-box-link shery-project-hover block"
        aria-label={`Visit ${title} project site`}
        onFocus={handleLinkFocus}
        onBlur={handleLinkBlur}
      >
        <div
          ref={mediaRef}
          className="project-box-media"
          onPointerEnter={handleMediaPointerEnter}
          onPointerMove={handleMediaPointerMove}
          onPointerLeave={handleMediaPointerLeave}
        >
          <img
            src={img}
            alt={`${title} project preview`}
            decoding="async"
            className="project-box-img w-full object-cover brightness-[45%] transition duration-500 group-hover:scale-105 group-hover:brightness-[78%] group-focus-visible:brightness-[78%]"
          />
          {hoverImg && (
            <svg
              className="project-box-splash-svg"
              width="100%"
              height="100%"
              aria-hidden="true"
            >
              <defs>
                <filter
                  id={gooId}
                  filterUnits="userSpaceOnUse"
                  x="-160"
                  y="-160"
                  width="1200"
                  height="1200"
                  colorInterpolationFilters="sRGB"
                >
                  <feGaussianBlur in="SourceGraphic" stdDeviation="4.5" result="blur" />
                  <feColorMatrix
                    in="blur"
                    mode="matrix"
                    values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10"
                    result="goo"
                  />
                </filter>
                <mask
                  id={maskId}
                  maskUnits="objectBoundingBox"
                  x="0"
                  y="0"
                  width="1"
                  height="1"
                  maskContentUnits="userSpaceOnUse"
                >
                  <rect x="0" y="0" width="100%" height="100%" fill="black" />
                  <g filter={`url(#${gooId})`}>
                    <circle ref={coreBlobRef} cx="0" cy="0" r="0" fill="white" />
                    {Array.from({ length: WAKE_DROP_COUNT }, (_, dropIdx) => (
                      <circle
                        key={dropIdx}
                        ref={(el) => {
                          wakeDropRefs.current[dropIdx] = el;
                        }}
                        cx="0"
                        cy="0"
                        r="0"
                        fill="white"
                      />
                    ))}
                  </g>
                  <path
                    ref={splashPathRef}
                    d=""
                    fill="white"
                    fillRule="evenodd"
                    transform="translate(0 0) scale(0)"
                  />
                </mask>
              </defs>
              <g mask={`url(#${maskId})`}>
                <image
                  href={hoverImg}
                  x="0"
                  y="0"
                  width="100%"
                  height="100%"
                  preserveAspectRatio="xMidYMid slice"
                  className="project-box-splash-image"
                />
              </g>
            </svg>
          )}
          <span className="project-box-index" aria-hidden="true">
            {formattedIndex} / {formattedTotal}
          </span>
          <span className="project-box-live" aria-hidden="true">
            LIVE <MdArrowOutward />
          </span>
        </div>

        <div className="project-box-copy pointer-events-none">
          <h3 className="text-xl font-bold sm:text-2xl">{title}</h3>
          <p className="mt-1 max-w-[28ch] text-sm tracking-tight sm:text-base">{desc}</p>
        </div>
      </a>

      <a
        href={github}
        target="_blank"
        rel="noopener noreferrer"
        className="project-box-github shery-magnet"
      >
        <FaGithub aria-hidden="true" />
        <span>GitHub</span>
        <MdArrowOutward aria-hidden="true" />
      </a>
    </article>
  );
};

export default ProjectBox;
