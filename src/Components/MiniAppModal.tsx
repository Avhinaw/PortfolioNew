import { useEffect, useMemo, useState } from "react";
import { MdClose, MdMailOutline, MdOpenInNew, MdRadar } from "react-icons/md";
import { useBlackholeValue } from "../hooks/useBlackholePresence";
import { skillMapNodes } from "../data/SkillMap";
import flowersCatGif from "../assets/gifs/elgatitolover-elgatito-flowers.gif";
import catCuteGif from "../assets/gifs/cat-cute.gif";

type MiniAppId = "signal" | "contact" | "clock";

type MiniAppModalProps = {
  app: MiniAppId | null;
  onClose: () => void;
};

const MiniAppModal = ({ app, onClose }: MiniAppModalProps) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!app) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    document.body.classList.add("mini-app-modal-open");
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.classList.remove("mini-app-modal-open");
    };
  }, [app, onClose]);

  useEffect(() => {
    if (app !== "clock") return;
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [app]);

  const groupStats = useMemo(() => {
    const groups = new Map<string, { total: number; count: number }>();
    skillMapNodes.forEach((node) => {
      const current = groups.get(node.group) ?? { total: 0, count: 0 };
      groups.set(node.group, { total: current.total + node.level, count: current.count + 1 });
    });
    return [...groups.entries()].map(([group, value]) => ({ group, average: Math.round(value.total / value.count), count: value.count }));
  }, []);

  const { renderedValue: renderedApp, isClosing } = useBlackholeValue(app);

  if (!renderedApp) return null;

  const content = (() => {
    if (renderedApp === "signal") {
      return (
        <div className="mini-signal-app">
          <div className="mini-signal-summary"><MdRadar aria-hidden="true" /><div><strong>Skill signal online</strong><span>{skillMapNodes.length} nodes are broadcasting from the tracker.</span></div></div>
          <div className="mini-signal-list">{groupStats.map((item) => <div key={item.group}><span>{item.group}<small>{item.count} nodes</small></span><strong>{item.average}%</strong><i><b style={{ width: `${item.average}%` }} /></i></div>)}</div>
        </div>
      );
    }

    if (renderedApp === "contact") {
      return (
        <div className="mini-contact-app">
          <div className="mini-contact-hero">
            <img
              src={flowersCatGif}
              alt="Cute cat offering flowers"
              className="mini-contact-gif"
            />
            <div><strong>Build something with a point of view.</strong><p>For frontend, motion, Web3, and product interface work, send a quick signal.</p></div>
          </div>
          <a className="mini-app-primary-link" href="mailto:avhinaaw@gmail.com?subject=Portfolio%20enquiry"><MdMailOutline aria-hidden="true" />Start an email</a>
          <a className="mini-app-secondary-link" href="https://github.com/Avhinaw" target="_blank" rel="noopener noreferrer">View GitHub <MdOpenInNew aria-hidden="true" /></a>
        </div>
      );
    }

    return (
      <div className="mini-clock-app">
        <img src={catCuteGif} alt="Cute cat checking the time" className="mini-clock-gif" />
        <strong>{new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(now)}</strong>
        <span>{new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(now)}</span>
        <small>Your local browser time · zero missed deadlines</small>
      </div>
    );
  })();

  const title = renderedApp === "signal" ? "Signal Board" : renderedApp === "contact" ? "Direct Line" : "Local Time";
  const description = renderedApp === "signal" ? "A quick read of the skill network." : renderedApp === "contact" ? "A simple way to send the next brief." : "A small time anchor for the person browsing.";

  return (
    <div className={`mini-app-modal-backdrop blackhole-backdrop ${isClosing ? "is-closing" : ""}`} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !isClosing) onClose(); }}>
      <section className="mini-app-modal blackhole-content" role="dialog" aria-modal="true" aria-labelledby="mini-app-title">
        <div className="mini-app-heading"><div><p>Mini app / utility layer</p><h2 id="mini-app-title">{title}</h2><span>{description}</span></div><button type="button" onClick={onClose} aria-label="Close mini app"><MdClose aria-hidden="true" /></button></div>
        <div className="mini-app-content">{content}</div>
      </section>
    </div>
  );
};

export type { MiniAppId };
export default MiniAppModal;
