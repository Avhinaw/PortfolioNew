import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { SkillNode } from "../data/SkillMap";
import { subscribeSmoothScroll } from "../services/smoothScroll";

export type RibbonFormation = "orbit" | "helix" | "chain";

type RibbonStyle = {
  id: string;
  bg: string;
  fg: string;
  edge: string;
  skillIds: string[];
};

const RIBBON_STYLES: RibbonStyle[] = [
  {
    id: "frontend",
    bg: "#ff1487",
    fg: "#0a0a10",
    edge: "#ff7bc0",
    skillIds: [
      "react",
      "typescript",
      "javascript",
      "redux",
      "html",
      "tailwind",
      "threejs",
      "webgl",
      "gsap",
      "motion",
      "dart",
      "flutter",
      "responsive",
    ],
  },
  {
    id: "backend",
    bg: "#00e5ff",
    fg: "#06131a",
    edge: "#8df5ff",
    skillIds: [
      "node",
      "express",
      "python",
      "sql",
      "rest-apis",
      "json",
      "integrations",
      "authentication",
    ],
  },
  {
    id: "ai",
    bg: "#5833ff",
    fg: "#ffffff",
    edge: "#9b85ff",
    skillIds: [
      "ai",
      "langchain",
      "rag",
      "n8n",
      "ai-integrations",
      "system-design",
      "scalable-architecture",
      "ai-prompting",
      "openai",
      "huggingface",
    ],
  },
  {
    id: "devops",
    bg: "#f4f6fb",
    fg: "#090a10",
    edge: "#ffffff",
    skillIds: [
      "devops",
      "git",
      "vite",
      "postman",
      "wordpress",
      "ghl",
      "notion",
      "testing-debugging",
    ],
  },
  {
    id: "web3",
    bg: "#ccff1a",
    fg: "#090a10",
    edge: "#ebff9c",
    skillIds: ["web3", "blockchain", "aeo-seo", "responsive-web"],
  },
];

function createRibbonTexture(style: RibbonStyle, skillById: Map<string, SkillNode>) {
  const canvas = document.createElement("canvas");
  canvas.width = 4096;
  canvas.height = 148;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = style.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = style.edge;
    ctx.fillRect(0, 0, canvas.width, 5);
    ctx.fillRect(0, canvas.height - 5, canvas.width, 5);

    const labels = style.skillIds
      .map((id) => skillById.get(id)?.label.toUpperCase() ?? id.toUpperCase())
      .join("   ◆   ");
    const unit = `${labels}   ✦   `;

    ctx.fillStyle = style.fg;
    ctx.font = "900 54px 'Space Grotesk', 'Inter', system-ui, sans-serif";
    ctx.textBaseline = "middle";

    const measured = Math.max(260, ctx.measureText(unit).width);
    const repeats = Math.max(1, Math.round(canvas.width / measured));
    const scaleX = canvas.width / (repeats * measured);

    ctx.save();
    ctx.scale(scaleX, 1);
    let x = 0;
    for (let i = 0; i < repeats + 1; i += 1) {
      ctx.fillText(unit, x, canvas.height / 2 + 2);
      x += measured;
    }
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(1, 1);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds a smooth, twist-free 3D ribbon mesh along a sampled parametric path.
 */
function buildParametricRibbonGeometry(
  segments: number,
  halfWidth: number,
  closed: boolean,
  samplePoint: (u: number) => { pos: THREE.Vector3; widthDir: THREE.Vector3 },
) {
  const count = segments + 1;
  const positions = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i < count; i += 1) {
    const u = i / segments;
    const { pos, widthDir } = samplePoint(u);
    const w = widthDir.clone().normalize().multiplyScalar(halfWidth);

    const top = pos.clone().add(w);
    const bot = pos.clone().sub(w);

    const vIdx = i * 2;
    positions[vIdx * 3] = top.x;
    positions[vIdx * 3 + 1] = top.y;
    positions[vIdx * 3 + 2] = top.z;

    positions[(vIdx + 1) * 3] = bot.x;
    positions[(vIdx + 1) * 3 + 1] = bot.y;
    positions[(vIdx + 1) * 3 + 2] = bot.z;

    uvs[vIdx * 2] = u;
    uvs[vIdx * 2 + 1] = 1;
    uvs[(vIdx + 1) * 2] = u;
    uvs[(vIdx + 1) * 2 + 1] = 0;

    if (i < segments) {
      const a = vIdx;
      const b = vIdx + 1;
      const c = vIdx + 2;
      const d = vIdx + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  if (closed) {
    // Seam already shares u=0 and u=1 positions cleanly
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function drawCenterPosterCanvas(
  canvas: HTMLCanvasElement,
  skill: SkillNode,
  trackedCount: number,
  totalCount: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Editorial micro header
  ctx.fillStyle = "rgba(204, 255, 26, 0.96)";
  ctx.font = "700 26px 'DM Mono', monospace";
  ctx.fillText(
    `${skill.group.toUpperCase()}  //  ${String(trackedCount).padStart(2, "0")}/${String(totalCount).padStart(2, "0")}`,
    w / 2,
    h * 0.24,
  );

  // Stacked hero wordmark
  const words = skill.label.toUpperCase().split(/\s+/);
  ctx.fillStyle = "#ffffff";
  if (words.length >= 2) {
    ctx.font = "900 108px 'Syne', 'Space Grotesk', sans-serif";
    ctx.fillText(words[0], w / 2, h * 0.44, w * 0.9);
    ctx.fillText(words.slice(1).join(" "), w / 2, h * 0.64, w * 0.9);
  } else {
    ctx.font = "900 128px 'Syne', 'Space Grotesk', sans-serif";
    ctx.fillText(skill.label.toUpperCase(), w / 2, h * 0.52, w * 0.9);
  }

  // Bottom signal readout
  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  ctx.font = "600 22px 'DM Mono', monospace";
  ctx.fillText(`PROFICIENCY ${skill.level}%`, w / 2, h * 0.8);
}

type SkillRibbons3DProps = {
  skills: SkillNode[];
  activeSkill: SkillNode;
  trackedCount: number;
  formation: RibbonFormation;
  onSelectSkill: (id: string) => void;
};

const SkillRibbons3D = ({
  skills,
  activeSkill,
  trackedCount,
  formation,
  onSelectSkill,
}: SkillRibbons3DProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const centerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const centerTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const activeSkillRef = useRef(activeSkill);
  const trackedCountRef = useRef(trackedCount);
  const formationRef = useRef<RibbonFormation>(formation);
  const onSelectSkillRef = useRef(onSelectSkill);
  const ringPulseRef = useRef<Record<string, number>>({});
  const formationGroupsRef = useRef<Record<RibbonFormation, THREE.Group> | null>(null);
  const renderOnceRef = useRef<(() => void) | null>(null);

  activeSkillRef.current = activeSkill;
  trackedCountRef.current = trackedCount;
  formationRef.current = formation;
  onSelectSkillRef.current = onSelectSkill;

  useEffect(() => {
    const canvas = centerCanvasRef.current;
    const texture = centerTextureRef.current;
    if (!canvas || !texture) return;

    drawCenterPosterCanvas(canvas, activeSkill, trackedCount, skills.length);
    texture.needsUpdate = true;

    const matchingStyle = RIBBON_STYLES.find((s) => s.skillIds.includes(activeSkill.id));
    if (matchingStyle) {
      ringPulseRef.current[matchingStyle.id] = 1;
    }
    renderOnceRef.current?.();
  }, [activeSkill, trackedCount, skills.length]);

  useEffect(() => {
    const groups = formationGroupsRef.current;
    if (!groups) return;
    groups.orbit.visible = formation === "orbit";
    groups.helix.visible = formation === "helix";
    groups.chain.visible = formation === "chain";
    renderOnceRef.current?.();
  }, [formation]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const skillById = new Map(skills.map((item) => [item.id, item]));
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = "spidey-ribbons-canvas";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
    camera.position.set(0, 0.05, 8.2);

    // Sculptural 3-point lighting for rich curvature shading on ribbons
    const ambient = new THREE.AmbientLight(0xffffff, 0.65);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
    keyLight.position.set(4, 6, 7);
    const rimLight = new THREE.DirectionalLight(0x9a82ff, 0.9);
    rimLight.position.set(-5, -4, -4);
    scene.add(ambient, keyLight, rimLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Center typographic plane occluded naturally by front/back ribbon passes
    const centerCanvas = document.createElement("canvas");
    centerCanvas.width = 1024;
    centerCanvas.height = 560;
    drawCenterPosterCanvas(
      centerCanvas,
      activeSkillRef.current,
      trackedCountRef.current,
      skills.length,
    );
    centerCanvasRef.current = centerCanvas;

    const centerTexture = new THREE.CanvasTexture(centerCanvas);
    centerTexture.colorSpace = THREE.SRGBColorSpace;
    centerTexture.anisotropy = 4;
    centerTextureRef.current = centerTexture;

    const centerGeo = new THREE.PlaneGeometry(3.7, 2.02);
    const centerMat = new THREE.MeshBasicMaterial({
      map: centerTexture,
      transparent: true,
      alphaTest: 0.02,
      side: THREE.DoubleSide,
    });
    const centerMesh = new THREE.Mesh(centerGeo, centerMat);
    rootGroup.add(centerMesh);

    const textures: THREE.CanvasTexture[] = [];
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    const createMaterial = (style: RibbonStyle) => {
      const texture = createRibbonTexture(style, skillById);
      textures.push(texture);
      const mat = new THREE.MeshStandardMaterial({
        map: texture,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: texture,
        emissiveIntensity: 0.56,
        roughness: 0.42,
        metalness: 0.08,
        side: THREE.DoubleSide,
      });
      materials.push(mat);
      return { mat, texture };
    };

    type AnimatedRibbon = {
      mesh: THREE.Mesh;
      pivot: THREE.Group;
      texture: THREE.CanvasTexture;
      uvSpeed: number;
      spinSpeed: number;
      styleId: string;
    };

    const animatedRibbons: AnimatedRibbon[] = [];

    // 1. ORBIT FORMATION (Golden Hour / Mega Week wide sweeping elliptical bands)
    const orbitGroup = new THREE.Group();
    const orbitSpecs = [
      { rx: 3.15, rz: 2.25, hw: 0.24, yWave: 0.34, tx: 0.34, tz: -0.22, uvSpeed: 0.14, spin: 0.18 },
      { rx: 2.7, rz: 2.55, hw: 0.21, yWave: 0.26, tx: -0.44, tz: 0.36, uvSpeed: -0.11, spin: -0.14 },
      { rx: 2.35, rz: 1.95, hw: 0.19, yWave: 0.18, tx: 0.18, tz: 0.58, uvSpeed: 0.17, spin: 0.22 },
      { rx: 3.4, rz: 2.65, hw: 0.18, yWave: 0.42, tx: -0.24, tz: -0.52, uvSpeed: -0.13, spin: -0.12 },
      { rx: 2.9, rz: 2.85, hw: 0.17, yWave: 0.3, tx: 0.52, tz: -0.34, uvSpeed: 0.15, spin: 0.15 },
    ];

    orbitSpecs.forEach((spec, i) => {
      const style = RIBBON_STYLES[i];
      const { mat, texture } = createMaterial(style);
      const geo = buildParametricRibbonGeometry(128, spec.hw, true, (u) => {
        const theta = u * Math.PI * 2;
        const pos = new THREE.Vector3(
          spec.rx * Math.cos(theta),
          spec.yWave * Math.sin(theta * 2),
          spec.rz * Math.sin(theta),
        );
        const radial = new THREE.Vector3(Math.cos(theta), 0, Math.sin(theta));
        const widthDir = new THREE.Vector3(0, 1, 0).addScaledVector(radial, 0.16).normalize();
        return { pos, widthDir };
      });
      geometries.push(geo);

      const pivot = new THREE.Group();
      pivot.rotation.set(spec.tx, i * 0.6, spec.tz);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.ringId = style.id;
      pivot.add(mesh);
      orbitGroup.add(pivot);

      animatedRibbons.push({
        mesh,
        pivot,
        texture,
        uvSpeed: spec.uvSpeed,
        spinSpeed: spec.spin,
        styleId: style.id,
      });
    });

    // 2. HELIX FORMATION (Night Run / Wake Up Call coiling 3D spiral ribbons)
    const helixGroup = new THREE.Group();
    const helixSpecs = [
      { r: 2.25, pitch: 1.9, turns: 1.9, hw: 0.23, phase: 0, uvSpeed: 0.16, spin: 0.26 },
      { r: 2.05, pitch: 1.9, turns: 1.9, hw: 0.2, phase: Math.PI * 0.4, uvSpeed: -0.14, spin: 0.26 },
      { r: 2.45, pitch: 1.95, turns: 1.75, hw: 0.19, phase: Math.PI * 0.8, uvSpeed: 0.12, spin: 0.22 },
      { r: 2.15, pitch: 1.9, turns: 1.8, hw: 0.18, phase: Math.PI * 1.2, uvSpeed: -0.15, spin: 0.24 },
      { r: 2.35, pitch: 1.95, turns: 1.7, hw: 0.17, phase: Math.PI * 1.6, uvSpeed: 0.13, spin: 0.2 },
    ];

    helixSpecs.forEach((spec, i) => {
      const style = RIBBON_STYLES[i];
      const { mat, texture } = createMaterial(style);
      texture.repeat.set(1.5, 1);

      const geo = buildParametricRibbonGeometry(160, spec.hw, false, (u) => {
        const s = u - 0.5;
        const angle = s * Math.PI * 2 * spec.turns + spec.phase;
        const y = s * spec.pitch * spec.turns;
        const pos = new THREE.Vector3(spec.r * Math.cos(angle), y, spec.r * Math.sin(angle));

        const tangent = new THREE.Vector3(
          -spec.r * Math.sin(angle) * Math.PI * 2 * spec.turns,
          spec.pitch * spec.turns,
          spec.r * Math.cos(angle) * Math.PI * 2 * spec.turns,
        ).normalize();
        const radial = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
        const widthDir = new THREE.Vector3().crossVectors(tangent, radial).normalize();
        return { pos, widthDir };
      });
      geometries.push(geo);

      const pivot = new THREE.Group();
      pivot.rotation.z = -0.24;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.ringId = style.id;
      pivot.add(mesh);
      helixGroup.add(pivot);

      animatedRibbons.push({
        mesh,
        pivot,
        texture,
        uvSpeed: spec.uvSpeed,
        spinSpeed: spec.spin,
        styleId: style.id,
      });
    });

    // 3. CHAIN FORMATION (Chain Reaction interlocking kinetic rings across the stage)
    const chainGroup = new THREE.Group();
    const chainSpecs = [
      { cx: -2.6, r: 0.88, hw: 0.18, tx: 0.55, tz: 0.28, uvSpeed: 0.18, spin: 0.24 },
      { cx: -1.3, r: 0.94, hw: 0.19, tx: -0.62, tz: -0.22, uvSpeed: -0.16, spin: -0.24 },
      { cx: 0, r: 0.98, hw: 0.2, tx: 0.58, tz: -0.26, uvSpeed: 0.16, spin: 0.24 },
      { cx: 1.3, r: 0.94, hw: 0.19, tx: -0.58, tz: 0.22, uvSpeed: -0.16, spin: -0.24 },
      { cx: 2.6, r: 0.88, hw: 0.18, tx: 0.55, tz: -0.24, uvSpeed: 0.18, spin: 0.24 },
    ];

    chainSpecs.forEach((spec, i) => {
      const style = RIBBON_STYLES[i];
      const { mat, texture } = createMaterial(style);
      const geo = buildParametricRibbonGeometry(96, spec.hw, true, (u) => {
        const theta = u * Math.PI * 2;
        const pos = new THREE.Vector3(spec.r * Math.cos(theta), 0, spec.r * Math.sin(theta));
        const widthDir = new THREE.Vector3(0, 1, 0);
        return { pos, widthDir };
      });
      geometries.push(geo);

      const pivot = new THREE.Group();
      pivot.position.set(spec.cx, i % 2 === 0 ? -0.15 : 0.15, 0);
      pivot.rotation.set(spec.tx, 0, spec.tz);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.ringId = style.id;
      pivot.add(mesh);
      chainGroup.add(pivot);

      animatedRibbons.push({
        mesh,
        pivot,
        texture,
        uvSpeed: spec.uvSpeed,
        spinSpeed: spec.spin,
        styleId: style.id,
      });
    });

    rootGroup.add(orbitGroup, helixGroup, chainGroup);
    formationGroupsRef.current = {
      orbit: orbitGroup,
      helix: helixGroup,
      chain: chainGroup,
    };
    orbitGroup.visible = formationRef.current === "orbit";
    helixGroup.visible = formationRef.current === "helix";
    chainGroup.visible = formationRef.current === "chain";

    const updateSize = () => {
      const width = Math.max(240, container.clientWidth);
      const height = Math.max(240, container.clientHeight);
      const aspect = width / height;
      const minZForWidth =
        3.9 / (Math.tan(THREE.MathUtils.degToRad(20)) * Math.max(0.55, aspect));
      camera.aspect = aspect;
      camera.position.z = Math.max(8.0, Math.min(13.5, minZForWidth));
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };

    updateSize();
    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateSize) : null;
    resizeObserver?.observe(container);
    window.addEventListener("resize", updateSize, { passive: true });

    let targetTiltX = 0.08;
    let targetTiltY = 0;
    let currentTiltX = 0.08;
    let currentTiltY = 0;
    let scrollBoost = 0;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragMoved = false;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const onPointerDown = (event: PointerEvent) => {
      isDragging = true;
      dragMoved = false;
      dragStartX = event.clientX;
      dragStartY = event.clientY;
    };

    const onPointerMove = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      if (isDragging) {
        const dx = event.clientX - dragStartX;
        const dy = event.clientY - dragStartY;
        if (Math.hypot(dx, dy) > 4) dragMoved = true;
        dragStartX = event.clientX;
        dragStartY = event.clientY;
        targetTiltY += dx * 0.008;
        targetTiltX = Math.max(-0.55, Math.min(0.55, targetTiltX + dy * 0.006));
      } else {
        const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        targetTiltY += (nx * 0.24 - targetTiltY) * 0.05;
        targetTiltX += (-ny * 0.16 + 0.08 - targetTiltX) * 0.05;
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      const wasClick = isDragging && !dragMoved;
      isDragging = false;
      if (!wasClick) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const activeGroup = formationGroupsRef.current?.[formationRef.current];
      if (!activeGroup) return;

      const hits = raycaster.intersectObjects(activeGroup.children, true);
      if (hits.length > 0) {
        const ringId = hits[0].object.userData.ringId as string | undefined;
        const style = RIBBON_STYLES.find((s) => s.id === ringId);
        if (style && style.skillIds.length > 0) {
          const currentIdx = style.skillIds.indexOf(activeSkillRef.current.id);
          const nextId =
            style.skillIds[(currentIdx + 1) % style.skillIds.length] ?? style.skillIds[0];
          onSelectSkillRef.current(nextId);
        }
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });

    const unsubscribeScroll = subscribeSmoothScroll((lenis) => {
      scrollBoost = Math.min(2.8, Math.abs(lenis.velocity) * 0.06);
    });

    let rafId = 0;
    let isVisible = true;
    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      rafId = 0;
      if (!isVisible) return;

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      currentTiltX += (targetTiltX - currentTiltX) * 0.08;
      currentTiltY += (targetTiltY - currentTiltY) * 0.08;
      scrollBoost *= 0.92;

      rootGroup.rotation.x = currentTiltX;
      rootGroup.rotation.y = currentTiltY;
      centerMesh.rotation.y = -currentTiltY * 0.48;
      centerMesh.rotation.x = -currentTiltX * 0.48;
      centerMesh.position.y = formationRef.current === "chain" ? 1.55 : 0;

      const mult = 1 + scrollBoost;
      for (let i = 0; i < animatedRibbons.length; i += 1) {
        const item = animatedRibbons[i];
        if (!reducedMotion) {
          item.texture.offset.x = (item.texture.offset.x + item.uvSpeed * mult * dt) % 1;
          item.mesh.rotation.y += item.spinSpeed * mult * dt;
        }
        const pulse = ringPulseRef.current[item.styleId] ?? 0;
        if (pulse > 0.005) {
          const s = 1 + pulse * 0.06;
          item.pivot.scale.set(s, s, s);
          ringPulseRef.current[item.styleId] = pulse * 0.88;
        } else if (item.pivot.scale.x !== 1) {
          item.pivot.scale.set(1, 1, 1);
        }
      }

      renderer.render(scene, camera);

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const startLoop = () => {
      if (!rafId && isVisible) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entry]) => {
              isVisible = entry.isIntersecting;
              if (isVisible) {
                startLoop();
              } else if (rafId) {
                window.cancelAnimationFrame(rafId);
                rafId = 0;
              }
            },
            { rootMargin: "140px 0px" },
          )
        : null;

    observer?.observe(container);
    renderOnceRef.current = () => {
      if (reducedMotion) {
        centerMesh.position.y = formationRef.current === "chain" ? 1.55 : 0;
        renderer.render(scene, camera);
      }
    };
    startLoop();

    return () => {
      renderOnceRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      resizeObserver?.disconnect();
      unsubscribeScroll();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("resize", updateSize);

      centerGeo.dispose();
      centerMat.dispose();
      centerTexture.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      formationGroupsRef.current = null;
      centerCanvasRef.current = null;
      centerTextureRef.current = null;
    };
  }, [skills]);

  return (
    <div
      ref={containerRef}
      className="spidey-ribbons-stage"
      aria-label="Interactive 3D kinetic skill ribbons. Drag to orbit or click any ribbon to cycle skills."
    />
  );
};

export default SkillRibbons3D;
