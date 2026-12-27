import { useEffect, useRef, useState } from "react";
import { MdVolumeOff, MdVolumeUp, MdOpenInFull, MdCloseFullscreen } from "react-icons/md";
import faceOne from "../assets/charaters/img1.webp";
import faceTwo from "../assets/charaters/img2.webp";
import danceVideo from "../assets/charaters/viedd.mp4";

type NodeItem = {
  id: string;
  label: string;
  xPct: number;
  yPct: number;
};

type Spark = {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  text?: string;
};

type DanceMove = "lungi" | "bump";
type ExcursionAction = "whack" | "lungi" | "bump" | "inspect";

type CharacterConfig = {
  id: "cool-miner" | "wide-miner";
  name: string;
  faceSrc: string;
  shirtColor: string;
  pantsColor: string;
  pickColor: string;
  lungiColor: string;
  quotes: string[];
  danceQuotes: Record<DanceMove, string[]>;
  excursionQuotes: Record<ExcursionAction, string[]>;
};

const mineNodes: NodeItem[] = [
  { id: "jsx", label: "</>", xPct: 16, yPct: 76 },
  { id: "gem", label: "◆", xPct: 42, yPct: 52 },
  { id: "ops", label: "⚡", xPct: 64, yPct: 76 },
];

const danceMoves: DanceMove[] = ["lungi", "bump"];
const excursionActions: ExcursionAction[] = ["whack", "lungi", "bump", "inspect"];

const characters: CharacterConfig[] = [
  {
    id: "cool-miner",
    name: "Shades",
    faceSrc: faceOne,
    shirtColor: "#ff4fb3",
    pantsColor: "#1f2937",
    pickColor: "#8cf3c6",
    lungiColor: "#fff8e7",
    quotes: ["bonk!", "no slop", "mining bugs", "ship it!!", "ez clap", "tag!"],
    danceQuotes: {
      lungi: ["LUNGI DANCE!", "THALAIVA!", "LUNGI UP!!"],
      bump: ["BUMP BUMP!", "CHECK THIS!", "OOPS MY BAD"],
    },
    excursionQuotes: {
      whack: ["BONK!", "MINED IT!", "NO BUGS HERE"],
      lungi: ["LUNGI DROP!", "THALAIVA!!"],
      bump: ["BOOP!!", "CHEEKY BUMP!"],
      inspect: ["OOH SHINY!", "NICE CLICK!", "SEEMS LEGIT"],
    },
  },
  {
    id: "wide-miner",
    name: "Sniffer",
    faceSrc: faceTwo,
    shirtColor: "#f4ff3b",
    pantsColor: "#1e293b",
    pickColor: "#60a5fa",
    lungiColor: "#ffedd5",
    quotes: ["lgtm", "prod?!", "git push -f", "ooh shiny", "10x dev", "yo!"],
    danceQuotes: {
      lungi: ["AE LUNGI!", "RAJINI MODE", "FULL SWAG!"],
      bump: ["WIGGLE WIGGLE", "CHEEKY BUMP!", "BOING!"],
    },
    excursionQuotes: {
      whack: ["WHACK!", "FOUND PIXEL!", "FIXED IT!"],
      lungi: ["AE LUNGI!!", "SHAADI TIME"],
      bump: ["WIGGLE!!", "HEHEHE!"],
      inspect: ["WHO DIS?", "CLEAN UI!", "10/10 CLICK"],
    },
  },
];

type SimActor = {
  x: number;
  y: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  state: "roam" | "mine" | "play" | "hop" | "dance";
  danceMove: DanceMove;
  dancePhase: number;
  timer: number;
  hopZ: number;
  hopVz: number;
  swingPhase: number;
  walkPhase: number;
  targetNodeIdx: number;
};

type ExcursionState = {
  actorIdx: 0 | 1;
  phase: "run-to" | "act" | "run-back";
  action: ExcursionAction;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facing: 1 | -1;
  timer: number;
  animPhase: number;
  hopZ: number;
  hopVz: number;
  lastWhackTick: number;
};

type CharacterVisualProps = {
  char: CharacterConfig;
  bubble: string | null;
};

const CharacterVisual = ({ char, bubble }: CharacterVisualProps) => (
  <>
    {bubble && (
      <span className="hero-char-bubble" aria-hidden="true">
        {bubble}
      </span>
    )}
    <span className="hero-char-shadow" aria-hidden="true" />
    <span className="hero-char-rig" aria-hidden="true">
      <span className={`hero-char-head hero-char-head--${char.id}`}>
        <img src={char.faceSrc} alt="" draggable={false} />
      </span>

      <svg className="hero-char-body" viewBox="0 0 64 46" width="48" height="34" fill="none">
        <g className="hero-char-leg-back">
          <rect x="24" y="25" width="7" height="13" rx="3.5" fill={char.pantsColor} stroke="#090d12" strokeWidth="2.5" />
          <rect x="23" y="34" width="10" height="5" rx="2.5" fill="#111827" stroke="#090d12" strokeWidth="2" />
        </g>

        <g className="hero-char-leg-front">
          <rect x="32" y="25" width="7" height="13" rx="3.5" fill={char.pantsColor} stroke="#090d12" strokeWidth="2.5" />
          <rect x="31" y="34" width="10" height="5" rx="2.5" fill="#111827" stroke="#090d12" strokeWidth="2" />
        </g>

        <g className="hero-char-upper">
          <g className="hero-char-bum">
            <circle cx="19" cy="24" r="6" fill={char.pantsColor} stroke="#090d12" strokeWidth="2.4" />
            <circle cx="18" cy="22" r="2.2" fill="rgba(255,255,255,0.22)" />
          </g>

          <g className="hero-char-arm-left">
            <rect x="12" y="10" width="11" height="6" rx="3" fill="#f3c6a5" stroke="#090d12" strokeWidth="2.2" />
          </g>

          <rect x="20" y="5" width="22" height="22" rx="8" fill={char.shirtColor} stroke="#090d12" strokeWidth="2.6" />
          <rect x="25" y="13" width="12" height="7" rx="3" fill="rgba(255,255,255,0.28)" stroke="#090d12" strokeWidth="1.6" />

          <g className="hero-char-lungi">
            <path
              d="M19 20 L43 20 L46 35 L17 35 Z"
              fill={char.lungiColor}
              stroke="#090d12"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path d="M25 20 L24 35 M32 20 L32 35 M39 20 L40 35" stroke={char.shirtColor} strokeWidth="1.6" />
            <path d="M18.5 25.5 L44 25.5 M17.5 30.5 L45 30.5" stroke={char.shirtColor} strokeWidth="1.6" />
          </g>

          <g className="hero-char-arm-pick">
            <rect x="36" y="10" width="12" height="6" rx="3" fill="#f3c6a5" stroke="#090d12" strokeWidth="2.2" />
            <rect x="44" y="-8" width="4.5" height="28" rx="2" transform="rotate(18 46 6)" fill="#c2834c" stroke="#090d12" strokeWidth="2" />
            <path
              d="M35 -5 C44 -12, 55 -10, 61 -2 L56 1 C51 -4, 44 -5, 38 -1 Z"
              fill={char.pickColor}
              stroke="#090d12"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </g>
        </g>
      </svg>
    </span>
  </>
);

type PoseVars = {
  headBob: number;
  headTilt: number;
  torsoShift: number;
  leftArmAngle: number;
  pickAngle: number;
  legSwing: number;
  actorTilt: number;
  lungiLift: number;
  bumPop: number;
  danceModeAttr: string;
};

const applyPoseVars = (el: HTMLElement, x: number, y: number, facing: 1 | -1, shadowScale: number, pose: PoseVars) => {
  el.dataset.dance = pose.danceModeAttr;
  el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  el.style.setProperty("--actor-facing", String(facing));
  el.style.setProperty("--actor-tilt", `${pose.actorTilt}deg`);
  el.style.setProperty("--head-bob", `${pose.headBob}px`);
  el.style.setProperty("--head-tilt", `${pose.headTilt}deg`);
  el.style.setProperty("--torso-shift", `${pose.torsoShift}px`);
  el.style.setProperty("--arm-left-angle", `${pose.leftArmAngle}deg`);
  el.style.setProperty("--pick-angle", `${pose.pickAngle}deg`);
  el.style.setProperty("--leg-swing", `${pose.legSwing}deg`);
  el.style.setProperty("--lungi-lift", `${pose.lungiLift}px`);
  el.style.setProperty("--bum-scale", String(1 + pose.bumPop * 0.42));
  el.style.setProperty("--bum-shift", `${-pose.bumPop * 5}px`);
  el.style.setProperty("--shadow-scale", String(shadowScale));
};

const HeroCharacters = () => {
  const stageRef = useRef<HTMLDivElement>(null);
  const actorElsRef = useRef<Array<HTMLButtonElement | null>>([null, null]);
  const excursionElRef = useRef<HTMLDivElement>(null);
  const excursionRef = useRef<ExcursionState | null>(null);
  const nextExcursionActorRef = useRef<0 | 1>(0);
  const lastAutoDanceRef = useRef<number>(performance.now());
  const actorsRef = useRef<SimActor[]>([
    {
      x: 70,
      y: 165,
      tx: 140,
      ty: 140,
      vx: 0,
      vy: 0,
      facing: 1,
      state: "roam",
      danceMove: "lungi",
      dancePhase: 0,
      timer: 1.6,
      hopZ: 0,
      hopVz: 0,
      swingPhase: 0,
      walkPhase: 0,
      targetNodeIdx: 0,
    },
    {
      x: 240,
      y: 155,
      tx: 190,
      ty: 150,
      vx: 0,
      vy: 0,
      facing: -1,
      state: "mine",
      danceMove: "bump",
      dancePhase: 0,
      timer: 2.0,
      hopZ: 0,
      hopVz: 0,
      swingPhase: 0,
      walkPhase: 0,
      targetNodeIdx: 2,
    },
  ]);

  const [bubbles, setBubbles] = useState<[string | null, string | null]>(["mining bugs", null]);
  const [excursionActorIdx, setExcursionActorIdx] = useState<0 | 1 | null>(null);
  const [excursionBubble, setExcursionBubble] = useState<string | null>(null);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const [globalSparks, setGlobalSparks] = useState<Spark[]>([]);
  const [hitNodeId, setHitNodeId] = useState<string | null>(null);
  const [isDancing, setIsDancing] = useState(false);
  const [isVideoExpanded, setIsVideoExpanded] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bubbleTimersRef = useRef<[number | undefined, number | undefined]>([undefined, undefined]);
  const excursionBubbleTimerRef = useRef<number | undefined>(undefined);
  const sparkIdRef = useRef(0);

  const showBubble = (index: 0 | 1, text: string, duration = 1800) => {
    if (bubbleTimersRef.current[index]) {
      window.clearTimeout(bubbleTimersRef.current[index]);
    }
    setBubbles((prev) => {
      const next: [string | null, string | null] = [...prev] as [string | null, string | null];
      next[index] = text;
      return next;
    });
    bubbleTimersRef.current[index] = window.setTimeout(() => {
      setBubbles((prev) => {
        const next: [string | null, string | null] = [...prev] as [string | null, string | null];
        next[index] = null;
        return next;
      });
    }, duration);
  };

  const showExcursionBubble = (text: string, duration = 1500) => {
    if (excursionBubbleTimerRef.current) {
      window.clearTimeout(excursionBubbleTimerRef.current);
    }
    setExcursionBubble(text);
    excursionBubbleTimerRef.current = window.setTimeout(() => {
      setExcursionBubble(null);
    }, duration);
  };

  const emitSparks = (x: number, y: number, label?: string, symbols: string[] = ["✦", "✧"]) => {
    const batch: Spark[] = Array.from({ length: 4 }, (_, i) => {
      const angle = -Math.PI * 0.85 + (i * Math.PI * 0.55) / 3 + (Math.random() - 0.5) * 0.25;
      const dist = 18 + Math.random() * 18;
      sparkIdRef.current += 1;
      return {
        id: sparkIdRef.current,
        x,
        y,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist - 8,
        text: i === 0 && label ? label : symbols[i % symbols.length],
      };
    });

    setSparks((prev) => [...prev.slice(-12), ...batch]);
    const ids = new Set(batch.map((s) => s.id));
    window.setTimeout(() => {
      setSparks((prev) => prev.filter((s) => !ids.has(s.id)));
    }, 620);
  };

  const emitGlobalSparks = (x: number, y: number, label?: string, symbols: string[] = ["✦", "✧"]) => {
    const batch: Spark[] = Array.from({ length: 4 }, (_, i) => {
      const angle = -Math.PI * 0.85 + (i * Math.PI * 0.55) / 3 + (Math.random() - 0.5) * 0.25;
      const dist = 20 + Math.random() * 18;
      sparkIdRef.current += 1;
      return {
        id: sparkIdRef.current,
        x,
        y,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist - 10,
        text: i === 0 && label ? label : symbols[i % symbols.length],
      };
    });

    setGlobalSparks((prev) => [...prev.slice(-12), ...batch]);
    const ids = new Set(batch.map((s) => s.id));
    window.setTimeout(() => {
      setGlobalSparks((prev) => prev.filter((s) => !ids.has(s.id)));
    }, 620);
  };

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.defaultMuted = true;
    v.muted = isVideoMuted;
    void v.play().catch(() => {});
  }, [isVideoMuted]);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    let rafId = 0;
    let lastDrawAt = 0;
    let lastVideoTime = -1;
    let bufSize = 0;
    let visited = new Uint8Array(0);
    let queue = new Int32Array(0);

    const renderCutoutFrame = (force = false) => {
      if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return;
      if (!force && video.currentTime === lastVideoTime) return;
      lastVideoTime = video.currentTime;

      const cw = 180;
      const ch = Math.max(120, Math.round((cw * video.videoHeight) / video.videoWidth));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      const total = cw * ch;
      if (bufSize !== total) {
        bufSize = total;
        visited = new Uint8Array(total);
        queue = new Int32Array(total);
      } else {
        visited.fill(0);
      }

      ctx.drawImage(video, 0, 0, cw, ch);
      const img = ctx.getImageData(0, 0, cw, ch);
      const d = img.data;

      let head = 0;
      let tail = 0;
      const threshold = 28;

      const trySeed = (idx: number) => {
        if (visited[idx]) return;
        const o = idx * 4;
        if (Math.max(d[o], d[o + 1], d[o + 2]) <= threshold) {
          visited[idx] = 1;
          queue[tail++] = idx;
        }
      };

      // Seed flood-fill from all 4 outer edges so dark hair/pants inside silhouette stay opaque
      for (let x = 0; x < cw; x++) {
        trySeed(x);
        trySeed((ch - 1) * cw + x);
      }
      for (let y = 0; y < ch; y++) {
        trySeed(y * cw);
        trySeed(y * cw + (cw - 1));
      }

      while (head < tail) {
        const idx = queue[head++];
        const o = idx * 4;
        d[o + 3] = 0;

        const x = idx % cw;
        const y = (idx - x) / cw;

        if (x > 0) trySeed(idx - 1);
        if (x < cw - 1) trySeed(idx + 1);
        if (y > 0) trySeed(idx - cw);
        if (y < ch - 1) trySeed(idx + cw);
      }

      // Clear pure-black enclosed pockets (e.g. under bent arms) & small bottom-left prop corner
      for (let y = 0; y < ch; y++) {
        const row = y * cw;
        for (let x = 0; x < cw; x++) {
          const idx = row + x;
          if (visited[idx]) continue;
          const o = idx * 4;
          const maxCh = Math.max(d[o], d[o + 1], d[o + 2]);
          if (maxCh <= 8 || (y > ch * 0.93 && x < cw * 0.24)) {
            visited[idx] = 1;
            d[o + 3] = 0;
          }
        }
      }

      // Soften 1px silhouette edge against dark compression halo + feather bottom edge
      const bottomFadeStart = Math.floor(ch * 0.95);
      for (let y = 1; y < ch - 1; y++) {
        const row = y * cw;
        for (let x = 1; x < cw - 1; x++) {
          const idx = row + x;
          if (visited[idx]) continue;
          const o = idx * 4;
          if (
            visited[idx - 1] ||
            visited[idx + 1] ||
            visited[idx - cw] ||
            visited[idx + cw]
          ) {
            const maxCh = Math.max(d[o], d[o + 1], d[o + 2]);
            if (maxCh < 58) {
              d[o + 3] = Math.max(0, Math.min(255, Math.round((maxCh - 18) * 6.5)));
            }
          }
          if (y >= bottomFadeStart) {
            const fade = 1 - (y - bottomFadeStart) / Math.max(1, ch - bottomFadeStart);
            d[o + 3] = Math.round(d[o + 3] * fade);
          }
        }
      }

      ctx.putImageData(img, 0, 0);
    };

    const onLoadedData = () => renderCutoutFrame(true);
    video.addEventListener("loadeddata", onLoadedData);

    const loop = (now: number) => {
      if (now - lastDrawAt >= 32) {
        lastDrawAt = now;
        renderCutoutFrame();
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      video.removeEventListener("loadeddata", onLoadedData);
    };
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const placeStatic = () => {
      const rect = stage.getBoundingClientRect();
      const w = Math.max(240, rect.width);
      const h = Math.max(190, rect.height);
      const defaults = [
        { x: w * 0.3, y: h * 0.72, facing: 1 as const },
        { x: w * 0.7, y: h * 0.7, facing: -1 as const },
      ];
      defaults.forEach((pos, idx) => {
        const el = actorElsRef.current[idx];
        if (!el) return;
        applyPoseVars(el, pos.x, pos.y, pos.facing, 1, {
          headBob: 0,
          headTilt: 0,
          torsoShift: 0,
          leftArmAngle: 0,
          pickAngle: 0,
          legSwing: 0,
          actorTilt: 0,
          lungiLift: 0,
          bumPop: 0,
          danceModeAttr: "",
        });
      });
    };

    if (reducedMotion.matches) {
      placeStatic();
      return;
    }

    const startDance = (actor: SimActor, idx: number, forcedMove?: DanceMove) => {
      const move = forcedMove ?? danceMoves[Math.floor(Math.random() * danceMoves.length)];
      actor.state = "dance";
      actor.danceMove = move;
      actor.dancePhase = idx * 0.7;
      actor.vx = 0;
      actor.vy = 0;
      actor.timer = 2.6 + Math.random() * 0.9;
      lastAutoDanceRef.current = performance.now();
      const quotes = characters[idx].danceQuotes[move];
      showBubble(idx as 0 | 1, quotes[Math.floor(Math.random() * quotes.length)]);
    };

    const pickTargetInStage = (actor: SimActor, idx: number, w: number, h: number, now: number) => {
      const padX = 44;
      const minY = Math.max(76, h * 0.36);
      const maxY = Math.max(minY + 24, h - 22);
      const canAutoDance = now - lastAutoDanceRef.current > 15000;
      const roll = Math.random();

      if (canAutoDance && roll < 0.12) {
        startDance(actor, idx);
      } else if (roll < 0.56) {
        const nodeIdx = Math.floor(Math.random() * mineNodes.length);
        const node = mineNodes[nodeIdx];
        actor.targetNodeIdx = nodeIdx;
        actor.tx = (node.xPct / 100) * w + (idx === 0 ? -24 : 24);
        actor.ty = Math.min(maxY, Math.max(minY, (node.yPct / 100) * h + 6));
        actor.state = "roam";
        actor.timer = 2.6;
      } else if (roll < 0.84) {
        actor.tx = padX + Math.random() * Math.max(40, w - padX * 2);
        actor.ty = minY + Math.random() * Math.max(20, maxY - minY);
        actor.state = "roam";
        actor.timer = 1.8 + Math.random() * 1.6;
      } else {
        const other = actorsRef.current[idx === 0 ? 1 : 0];
        actor.tx = Math.min(w - padX, Math.max(padX, other.x + (idx === 0 ? -42 : 42)));
        actor.ty = Math.min(maxY, Math.max(minY, other.y + (Math.random() * 20 - 10)));
        actor.state = "play";
        actor.timer = 2.0;
      }
    };

    const handleGlobalClick = (event: MouseEvent) => {
      if (event.clientX <= 0 && event.clientY <= 0) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest(".hero-playground, [role='dialog'], .app-wheel-backdrop, .video-call-modal-backdrop")) {
        return;
      }

      const stageRect = stage.getBoundingClientRect();
      const idx = nextExcursionActorRef.current;
      nextExcursionActorRef.current = idx === 0 ? 1 : 0;

      const actor = actorsRef.current[idx];
      const currentEx = excursionRef.current;
      const startX =
        currentEx && currentEx.actorIdx === idx
          ? currentEx.x
          : Math.min(window.innerWidth - 36, Math.max(36, stageRect.left + actor.x));
      const startY =
        currentEx && currentEx.actorIdx === idx
          ? currentEx.y
          : Math.min(window.innerHeight - 24, Math.max(80, stageRect.top + actor.y));

      const targetX = Math.min(window.innerWidth - 32, Math.max(32, event.clientX));
      const targetY = Math.min(window.innerHeight - 16, Math.max(88, event.clientY + 10));
      const action = excursionActions[Math.floor(Math.random() * excursionActions.length)];

      excursionRef.current = {
        actorIdx: idx,
        phase: "run-to",
        action,
        x: startX,
        y: startY,
        targetX,
        targetY,
        facing: targetX >= startX ? 1 : -1,
        timer: 1.45,
        animPhase: 0,
        hopZ: 18,
        hopVz: 145,
        lastWhackTick: -1,
      };
      setExcursionActorIdx(idx);
      showExcursionBubble(idx === 0 ? "omw!" : "coming!", 850);
    };

    document.addEventListener("click", handleGlobalClick, { passive: true });

    let rect = stage.getBoundingClientRect();
    let lastTime = performance.now();
    let rafId = 0;

    const initW = Math.max(240, rect.width);
    const initH = Math.max(200, rect.height);
    actorsRef.current[0].x = initW * 0.28;
    actorsRef.current[0].y = initH * 0.74;
    actorsRef.current[0].tx = initW * 0.45;
    actorsRef.current[0].ty = initH * 0.62;
    actorsRef.current[1].x = initW * 0.74;
    actorsRef.current[1].y = initH * 0.72;
    actorsRef.current[1].tx = initW * 0.78;
    actorsRef.current[1].ty = initH * 0.74;

    const onResize = () => {
      rect = stage.getBoundingClientRect();
    };
    window.addEventListener("resize", onResize, { passive: true });

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      rect = stage.getBoundingClientRect();
      const w = Math.max(240, rect.width);
      const h = Math.max(200, rect.height);
      const padX = 40;
      const minY = Math.max(76, h * 0.36);
      const maxY = Math.max(minY + 24, h - 20);
      let anyDancing = false;

      // Update stage actors
      actorsRef.current.forEach((actor, idx) => {
        const el = actorElsRef.current[idx];
        if (!el) return;

        actor.timer -= dt;
        const dx = actor.tx - actor.x;
        const dy = actor.ty - actor.y;
        const dist = Math.hypot(dx, dy);

        const pose: PoseVars = {
          headBob: 0,
          headTilt: 0,
          torsoShift: 0,
          leftArmAngle: 0,
          pickAngle: 0,
          legSwing: 0,
          actorTilt: 0,
          lungiLift: 0,
          bumPop: 0,
          danceModeAttr: "",
        };
        let squatY = 0;
        let danceBounce = 0;

        if (actor.state === "dance") {
          anyDancing = true;
          pose.danceModeAttr = actor.danceMove;
          const prevBeat = Math.floor(actor.dancePhase / Math.PI);
          actor.dancePhase += dt * 13;
          const curBeat = Math.floor(actor.dancePhase / Math.PI);
          const s = Math.sin(actor.dancePhase);
          const c = Math.cos(actor.dancePhase);
          const bounce = Math.abs(s);

          if (curBeat !== prevBeat && Math.random() < 0.42 && excursionRef.current?.actorIdx !== idx) {
            emitSparks(actor.x + (Math.random() * 24 - 12), actor.y - 68, undefined, ["♪", "♫"]);
          }

          if (actor.danceMove === "lungi") {
            danceBounce = bounce * 8;
            squatY = (1 - bounce) * 3;
            pose.torsoShift = c * 3;
            pose.headBob = -bounce * 3;
            pose.headTilt = s * 11;
            pose.leftArmAngle = 42 - bounce * 18;
            pose.pickAngle = -118 + s * 28;
            pose.legSwing = s * 32;
            pose.actorTilt = c * 8;
            pose.lungiLift = -bounce * 4;
          } else {
            const fastWiggle = Math.sin(actor.dancePhase * 2.1);
            squatY = 4 + Math.abs(fastWiggle) * 3;
            pose.actorTilt = 16 + s * 6;
            pose.torsoShift = -3 - Math.abs(fastWiggle) * 4;
            pose.headBob = fastWiggle * 2;
            pose.headTilt = -18 + c * 9;
            pose.leftArmAngle = -35 + fastWiggle * 22;
            pose.pickAngle = 25 + fastWiggle * 20;
            pose.legSwing = fastWiggle * 12;
            pose.bumPop = Math.abs(fastWiggle);
          }

          if (actor.timer <= 0) {
            pickTargetInStage(actor, idx, w, h, now);
          }
        } else if (actor.state === "mine") {
          const prevSin = Math.sin(actor.swingPhase);
          actor.swingPhase += dt * 11;
          const nextSin = Math.sin(actor.swingPhase);
          pose.pickAngle = nextSin * 44;
          pose.leftArmAngle = -nextSin * 14;
          if (prevSin < 0.7 && nextSin >= 0.7 && excursionRef.current?.actorIdx !== idx) {
            const node = mineNodes[actor.targetNodeIdx];
            if (node) {
              setHitNodeId(node.id);
              window.setTimeout(() => setHitNodeId((cur) => (cur === node.id ? null : cur)), 180);
              emitSparks((node.xPct / 100) * w, (node.yPct / 100) * h - 10, idx === 0 ? "BONK!" : "CLINK!");
            }
          }
          if (actor.timer <= 0) {
            if (Math.random() < 0.45 && excursionRef.current?.actorIdx !== idx) {
              const cfg = characters[idx];
              showBubble(idx as 0 | 1, cfg.quotes[Math.floor(Math.random() * cfg.quotes.length)]);
            }
            pickTargetInStage(actor, idx, w, h, now);
          }
        } else if (actor.state === "play") {
          if (dist > 10) {
            const speed = 105;
            actor.vx = (dx / dist) * speed;
            actor.vy = (dy / dist) * speed;
            actor.x += actor.vx * dt;
            actor.y += actor.vy * dt;
            actor.facing = dx >= 0 ? 1 : -1;
            actor.walkPhase += dt * 15;
            pose.legSwing = Math.sin(actor.walkPhase) * 18;
            pose.actorTilt = Math.sin(actor.walkPhase) * 6;
            pose.leftArmAngle = -Math.sin(actor.walkPhase) * 20;
          } else {
            actor.vx = 0;
            actor.vy = 0;
            if (actor.hopZ <= 0.1) {
              actor.hopVz = 145;
              if (Math.random() < 0.55 && excursionRef.current?.actorIdx !== idx) {
                const cfg = characters[idx];
                showBubble(idx as 0 | 1, cfg.quotes[Math.floor(Math.random() * cfg.quotes.length)]);
              }
            }
          }
          if (actor.timer <= 0) {
            pickTargetInStage(actor, idx, w, h, now);
          }
        } else if (dist > 8) {
          const speed = actor.state === "hop" ? 135 : 88;
          actor.vx = (dx / dist) * speed;
          actor.vy = (dy / dist) * speed;
          actor.x += actor.vx * dt;
          actor.y += actor.vy * dt;
          actor.facing = dx >= 0 ? 1 : -1;
          actor.walkPhase += dt * 14;
          actor.swingPhase += dt * 3;
          pose.legSwing = Math.sin(actor.walkPhase) * 18;
          pose.actorTilt = Math.sin(actor.walkPhase) * 6;
          pose.pickAngle = Math.sin(actor.swingPhase) * 8;
          pose.leftArmAngle = -Math.sin(actor.walkPhase) * 16;
        } else {
          actor.vx = 0;
          actor.vy = 0;
          const node = mineNodes[actor.targetNodeIdx];
          if (node && Math.hypot((node.xPct / 100) * w - actor.x, (node.yPct / 100) * h - actor.y) < 52) {
            actor.state = "mine";
            actor.timer = 1.6 + Math.random() * 1.3;
            actor.facing = (node.xPct / 100) * w >= actor.x ? 1 : -1;
          } else if (actor.timer <= 0) {
            pickTargetInStage(actor, idx, w, h, now);
          }
        }

        if (actor.hopZ > 0 || actor.hopVz !== 0) {
          actor.hopZ += actor.hopVz * dt;
          actor.hopVz -= 560 * dt;
          if (actor.hopZ <= 0) {
            actor.hopZ = 0;
            actor.hopVz = 0;
          }
        }

        actor.x = Math.min(w - padX, Math.max(padX, actor.x));
        actor.y = Math.min(maxY, Math.max(minY, actor.y));

        const waddleY = actor.vx !== 0 || actor.vy !== 0 ? Math.abs(Math.sin(actor.walkPhase)) * 4 : 0;
        const verticalLift = actor.hopZ + waddleY + danceBounce - squatY;

        el.style.zIndex = String(Math.round(actor.y));
        applyPoseVars(
          el,
          actor.x,
          actor.y - verticalLift,
          actor.facing,
          Math.max(0.55, 1 - (actor.hopZ + danceBounce) / 70),
          pose,
        );
      });

      // Update site-wide excursion character if active
      const ex = excursionRef.current;
      const exEl = excursionElRef.current;
      if (ex && exEl) {
        const homeActor = actorsRef.current[ex.actorIdx];
        const homeX = rect.left + homeActor.x;
        const homeY = rect.top + homeActor.y;

        const exPose: PoseVars = {
          headBob: 0,
          headTilt: 0,
          torsoShift: 0,
          leftArmAngle: 0,
          pickAngle: 0,
          legSwing: 0,
          actorTilt: 0,
          lungiLift: 0,
          bumPop: 0,
          danceModeAttr: "",
        };
        let exLift = 0;

        if (ex.phase === "run-to") {
          const dx = ex.targetX - ex.x;
          const dy = ex.targetY - ex.y;
          const dist = Math.hypot(dx, dy);
          const speed = Math.max(460, dist * 2.4);
          if (dist > 14) {
            ex.x += (dx / dist) * speed * dt;
            ex.y += (dy / dist) * speed * dt;
            ex.facing = dx >= 0 ? 1 : -1;
            ex.animPhase += dt * 24;
            exLift = Math.abs(Math.sin(ex.animPhase)) * 6;
            exPose.legSwing = Math.sin(ex.animPhase) * 30;
            exPose.actorTilt = Math.sin(ex.animPhase) * 9 + 6;
            exPose.leftArmAngle = -Math.sin(ex.animPhase) * 26;
            exPose.pickAngle = Math.sin(ex.animPhase) * 22;
          } else {
            ex.x = ex.targetX;
            ex.y = ex.targetY;
            ex.phase = "act";
            ex.animPhase = 0;
            ex.hopVz = 150;
            const cfg = characters[ex.actorIdx];
            const quotes = cfg.excursionQuotes[ex.action];
            showExcursionBubble(quotes[Math.floor(Math.random() * quotes.length)], 1450);
          }
        } else if (ex.phase === "act") {
          ex.timer -= dt;
          ex.animPhase += dt * 13.5;
          const s = Math.sin(ex.animPhase);
          const c = Math.cos(ex.animPhase);
          const bounce = Math.abs(s);

          if (ex.action === "whack") {
            exPose.pickAngle = s * 52;
            exPose.leftArmAngle = -s * 18;
            exPose.actorTilt = s * 7;
            const whackTick = Math.floor(ex.animPhase / (Math.PI * 1.1));
            if (whackTick !== ex.lastWhackTick) {
              ex.lastWhackTick = whackTick;
              emitGlobalSparks(ex.x + ex.facing * 18, ex.y - 18, whackTick === 0 ? "BONK!" : undefined);
            }
          } else if (ex.action === "lungi") {
            exPose.danceModeAttr = "lungi";
            exLift = bounce * 8;
            exPose.torsoShift = c * 3;
            exPose.headBob = -bounce * 3;
            exPose.headTilt = s * 11;
            exPose.leftArmAngle = 42 - bounce * 18;
            exPose.pickAngle = -118 + s * 28;
            exPose.legSwing = s * 32;
            exPose.actorTilt = c * 8;
            exPose.lungiLift = -bounce * 4;
            if (Math.random() < 0.08) {
              emitGlobalSparks(ex.x, ex.y - 68, undefined, ["♪", "♫"]);
            }
          } else if (ex.action === "bump") {
            exPose.danceModeAttr = "bump";
            const fastWiggle = Math.sin(ex.animPhase * 2.1);
            exLift = -4 - Math.abs(fastWiggle) * 2;
            exPose.actorTilt = 16 + s * 6;
            exPose.torsoShift = -3 - Math.abs(fastWiggle) * 4;
            exPose.headBob = fastWiggle * 2;
            exPose.headTilt = -18 + c * 9;
            exPose.leftArmAngle = -35 + fastWiggle * 22;
            exPose.pickAngle = 25 + fastWiggle * 20;
            exPose.legSwing = fastWiggle * 12;
            exPose.bumPop = Math.abs(fastWiggle);
          } else {
            // inspect / hop wave
            exLift = bounce * 11;
            exPose.headTilt = s * 14;
            exPose.leftArmAngle = -125 + s * 25;
            exPose.pickAngle = -18 + c * 15;
            exPose.legSwing = s * 14;
          }

          if (ex.timer <= 0) {
            ex.phase = "run-back";
            ex.animPhase = 0;
            showExcursionBubble("brb!", 650);
          }
        } else {
          // run-back to playground
          const clampedTargetX = Math.min(window.innerWidth + 40, Math.max(-40, homeX));
          const clampedTargetY = Math.min(window.innerHeight + 40, Math.max(-40, homeY));
          const dx = clampedTargetX - ex.x;
          const dy = clampedTargetY - ex.y;
          const dist = Math.hypot(dx, dy);
          const speed = Math.max(500, dist * 2.6);

          if (dist > 16) {
            ex.x += (dx / dist) * speed * dt;
            ex.y += (dy / dist) * speed * dt;
            ex.facing = dx >= 0 ? 1 : -1;
            ex.animPhase += dt * 25;
            exLift = Math.abs(Math.sin(ex.animPhase)) * 6;
            exPose.legSwing = Math.sin(ex.animPhase) * 32;
            exPose.actorTilt = Math.sin(ex.animPhase) * 9 + 6;
            exPose.leftArmAngle = -Math.sin(ex.animPhase) * 26;
            exPose.pickAngle = Math.sin(ex.animPhase) * 22;
          } else {
            excursionRef.current = null;
            setExcursionActorIdx(null);
            homeActor.hopVz = 115;
            homeActor.facing = ex.facing;
          }
        }

        if (ex.hopZ > 0 || ex.hopVz !== 0) {
          ex.hopZ += ex.hopVz * dt;
          ex.hopVz -= 560 * dt;
          if (ex.hopZ <= 0) {
            ex.hopZ = 0;
            ex.hopVz = 0;
          }
        }

        applyPoseVars(
          exEl,
          ex.x,
          ex.y - exLift - ex.hopZ,
          ex.facing,
          Math.max(0.55, 1 - (ex.hopZ + Math.max(0, exLift)) / 70),
          exPose,
        );
      }

      setIsDancing((prev) => (prev !== anyDancing ? anyDancing : prev));
      rafId = window.requestAnimationFrame(tick);
    };

    const bubbleTimers = bubbleTimersRef.current;
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("click", handleGlobalClick);
      bubbleTimers.forEach((t) => t && window.clearTimeout(t));
      if (excursionBubbleTimerRef.current) window.clearTimeout(excursionBubbleTimerRef.current);
    };
  }, []);

  const pokeCharacter = (idx: 0 | 1) => {
    const actor = actorsRef.current[idx];
    const cfg = characters[idx];
    const nextMove = danceMoves[(danceMoves.indexOf(actor.danceMove) + 1) % danceMoves.length];
    actor.hopVz = 175;
    actor.state = "dance";
    actor.danceMove = nextMove;
    actor.dancePhase = 0;
    actor.timer = 2.8;
    const quotes = cfg.danceQuotes[nextMove];
    showBubble(idx, quotes[Math.floor(Math.random() * quotes.length)]);
    emitSparks(actor.x, actor.y - 52, nextMove === "lungi" ? "LUNGI!" : "BUMP!", ["♪", "♫", "✦"]);
  };

  const triggerDanceParty = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const firstMove = actorsRef.current[0].danceMove === "lungi" ? "bump" : "lungi";

    actorsRef.current.forEach((actor, idx) => {
      actor.state = "dance";
      actor.danceMove = firstMove;
      actor.dancePhase = idx * 0.6;
      actor.hopVz = 165;
      actor.vx = 0;
      actor.vy = 0;
      actor.timer = 3.2;
      const quotes = characters[idx].danceQuotes[firstMove];
      showBubble(idx as 0 | 1, quotes[Math.floor(Math.random() * quotes.length)], 2200);
    });

    emitSparks(
      rect.width * 0.5,
      rect.height * 0.45,
      firstMove === "lungi" ? "LUNGI DANCE!" : "BUMP MODE!",
      ["♪", "♫", "✦"],
    );
  };

  const toggleVideoExpanded = () => {
    const nextExpanded = !isVideoExpanded;
    setIsVideoExpanded(nextExpanded);

    if (nextExpanded) {
      const stage = stageRef.current;
      const rect = stage?.getBoundingClientRect();
      const w = rect?.width ?? 360;
      const h = rect?.height ?? 320;
      const irlQuotes = [
        ["LET HIM COOK!!", "10/10 MOVES!"],
        ["REAL FOOTAGE!!", "GO ABHINAV!!"],
      ];

      actorsRef.current.forEach((actor, idx) => {
        actor.state = "dance";
        actor.danceMove = idx === 0 ? "lungi" : "bump";
        actor.dancePhase = idx * 0.8;
        actor.tx = idx === 0 ? w * 0.16 : w * 0.84;
        actor.ty = h * 0.78;
        actor.facing = idx === 0 ? 1 : -1;
        actor.hopVz = 150;
        actor.timer = 4.2;
        showBubble(idx as 0 | 1, irlQuotes[idx][Math.floor(Math.random() * irlQuotes[idx].length)], 2400);
      });
      emitSparks(w * 0.5, h * 0.4, "IRL MODE!", ["♪", "♫", "✦"]);
    }
  };

  const toggleVideoMute = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const nextMuted = !isVideoMuted;
    setIsVideoMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (!nextMuted) {
        void videoRef.current.play().catch(() => {});
      }
    }
  };

  const handleNodeClick = (nodeIdx: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const node = mineNodes[nodeIdx];
    const nx = (node.xPct / 100) * rect.width;
    const ny = (node.yPct / 100) * rect.height;

    setHitNodeId(node.id);
    window.setTimeout(() => setHitNodeId((cur) => (cur === node.id ? null : cur)), 240);
    emitSparks(nx, ny - 10, "MINE!");

    actorsRef.current.forEach((actor, idx) => {
      actor.targetNodeIdx = nodeIdx;
      actor.tx = nx + (idx === 0 ? -24 : 24);
      actor.ty = Math.max(100, Math.min(rect.height - 22, ny + 6));
      actor.state = "hop";
      actor.hopVz = 135;
      actor.timer = 2.4;
    });
  };

  const handleStageClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest("button")) return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const cx = event.clientX - rect.left;
    const cy = Math.max(rect.height * 0.48, Math.min(rect.height - 22, event.clientY - rect.top));

    emitSparks(cx, cy, "GO!");
    actorsRef.current.forEach((actor, idx) => {
      actor.tx = Math.min(rect.width - 40, Math.max(40, cx + (idx === 0 ? -20 : 20)));
      actor.ty = cy;
      actor.state = "hop";
      actor.hopVz = 120;
      actor.timer = 2.0;
    });
  };

  return (
    <>
      <div
        className={`hero-playground ${isDancing ? "is-dancing" : ""}`}
        aria-label="Interactive mini miners playground — click anywhere on the site to call a character over"
      >
        <div className="hero-playground-topbar">
          <span className="hero-playground-badge">
            <i aria-hidden="true" />
            {isVideoExpanded ? "IRL // VIBE CAM" : isDancing ? "CREW // VIBE CHECK" : "CREW // ROAMING"}
          </span>
          <div className="hero-playground-actions">
            <button
              type="button"
              className="hero-dance-btn"
              onClick={triggerDanceParty}
              aria-label="Trigger Lungi or Bump dance break for both characters"
            >
              <span>♪ LUNGI / BUMP</span>
            </button>
            <button
              type="button"
              className={`hero-dance-btn hero-irl-btn ${isVideoExpanded ? "is-active" : ""}`}
              onClick={toggleVideoExpanded}
              aria-pressed={isVideoExpanded}
              aria-label={isVideoExpanded ? "Shrink IRL dance video" : "Expand IRL dance video"}
            >
              <span>{isVideoExpanded ? "↙ MINIMIZE" : "▶ IRL DANCE"}</span>
            </button>
          </div>
        </div>

        <div ref={stageRef} className="hero-playground-stage" onClick={handleStageClick}>
          <video
            ref={videoRef}
            src={danceVideo}
            autoPlay
            loop
            muted={isVideoMuted}
            playsInline
            preload="auto"
            className="hero-irl-video-source"
            aria-hidden="true"
          />

          <div
            className={`hero-irl-cutout-wrap ${isVideoExpanded ? "is-expanded" : ""}`}
            onClick={(event) => {
              event.stopPropagation();
              if ((event.target as HTMLElement).closest("button")) return;
              if (videoRef.current && videoRef.current.paused) {
                void videoRef.current.play().catch(() => {});
              }
              toggleVideoExpanded();
            }}
            role="button"
            tabIndex={0}
            aria-label={isVideoExpanded ? "Minimize dancing person cutout" : "Expand dancing person cutout"}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                toggleVideoExpanded();
              }
            }}
          >
            <canvas
              ref={canvasRef}
              className="hero-irl-cutout"
              aria-label="Abhinav dancing with transparent background"
            />
            <div className="hero-irl-cutout-controls">
              <button
                type="button"
                className="hero-irl-icon-btn"
                onClick={toggleVideoMute}
                aria-label={isVideoMuted ? "Unmute dance video" : "Mute dance video"}
                title={isVideoMuted ? "Unmute" : "Mute"}
              >
                {isVideoMuted ? <MdVolumeOff aria-hidden="true" /> : <MdVolumeUp aria-hidden="true" />}
              </button>
              <button
                type="button"
                className="hero-irl-icon-btn"
                onClick={(event) => {
                  event.stopPropagation();
                  toggleVideoExpanded();
                }}
                aria-label={isVideoExpanded ? "Minimize dance video" : "Expand dance video"}
                title={isVideoExpanded ? "Minimize" : "Expand"}
              >
                {isVideoExpanded ? <MdCloseFullscreen aria-hidden="true" /> : <MdOpenInFull aria-hidden="true" />}
              </button>
            </div>
          </div>

          {mineNodes.map((node, nodeIdx) => (
            <button
              key={node.id}
              type="button"
              className={`hero-mine-node ${hitNodeId === node.id ? "is-hit" : ""}`}
              style={{ left: `${node.xPct}%`, top: `${node.yPct}%` }}
              onClick={() => handleNodeClick(nodeIdx)}
              aria-label={`Send characters to mine ${node.label} block`}
            >
              <span>{node.label}</span>
            </button>
          ))}

          {sparks.map((spark) => (
            <span
              key={spark.id}
              className={`hero-mine-spark ${spark.text && spark.text.length > 1 ? "is-label" : ""}`}
              style={
                {
                  left: `${spark.x}px`,
                  top: `${spark.y}px`,
                  "--spark-dx": `${spark.dx}px`,
                  "--spark-dy": `${spark.dy}px`,
                } as React.CSSProperties
              }
              aria-hidden="true"
            >
              {spark.text ?? "✦"}
            </span>
          ))}

          {characters.map((char, idx) => (
            <button
              key={char.id}
              ref={(el) => {
                actorElsRef.current[idx] = el;
              }}
              type="button"
              className={`hero-character hero-character--${char.id} ${excursionActorIdx === idx ? "is-on-excursion" : ""}`}
              onClick={() => pokeCharacter(idx as 0 | 1)}
              aria-label={`${char.name} mini character with pickaxe — click to dance`}
            >
              <CharacterVisual char={char} bubble={bubbles[idx]} />
            </button>
          ))}
        </div>
      </div>

      {excursionActorIdx !== null && (
        <div className="hero-excursion-layer" aria-hidden="true">
          {globalSparks.map((spark) => (
            <span
              key={spark.id}
              className={`hero-mine-spark ${spark.text && spark.text.length > 1 ? "is-label" : ""}`}
              style={
                {
                  left: `${spark.x}px`,
                  top: `${spark.y}px`,
                  "--spark-dx": `${spark.dx}px`,
                  "--spark-dy": `${spark.dy}px`,
                } as React.CSSProperties
              }
            >
              {spark.text ?? "✦"}
            </span>
          ))}
          <div
            ref={excursionElRef}
            className={`hero-character hero-character--excursion hero-character--${characters[excursionActorIdx].id}`}
          >
            <CharacterVisual char={characters[excursionActorIdx]} bubble={excursionBubble} />
          </div>
        </div>
      )}
    </>
  );
};

export default HeroCharacters;
