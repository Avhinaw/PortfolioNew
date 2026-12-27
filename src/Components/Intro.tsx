import { FaLinkedin, FaGithub } from "react-icons/fa6";
import { SiMailtrap, SiGoogledocs } from "react-icons/si";
import { MdArrowOutward, MdBolt } from "react-icons/md";
import HeroCharacters from "./HeroCharacters";
import spiderLogo from "../assets/spider_man_logo.png";
import spiderHeroPop from "../assets/spider_man_left.png";
import resoluteLogo from "../assets/resolute_solutions.jpg";
import {
  getThemeStyleLabel,
  type ThemeStyleId,
} from "../data/ThemeStyle";

type IntroProps = {
  themeStyle: ThemeStyleId;
  isThemeAnimating: boolean;
  onThemeStyleChange: () => void;
};

const marqueeItems = [
  "REACT + TYPESCRIPT",
  "N8N AUTOMATIONS",
  "CI/CD PIPELINES",
  "WEB3 + SMART CONTRACTS",
  "MOTION & SHADERS",
  "DESIGN SYSTEMS",
  "DOCKER + ANDROID SDK",
  "FULL-STACK SHIPPING",
];

const Intro = ({
  themeStyle,
  isThemeAnimating,
  onThemeStyleChange,
}: IntroProps) => {
  const activeStyleLabel = getThemeStyleLabel(themeStyle);

  return (
    <header className="intro-hero">
      <button
        type="button"
        onClick={onThemeStyleChange}
        className={`shery-magnet theme-style-trigger theme-style-icon inline-flex h-11 w-11 items-center justify-center rounded-full transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current ${isThemeAnimating ? "is-animating" : ""}`}
        aria-label={`Current style: ${activeStyleLabel}. Click to switch visual style.`}
        title={`Style: ${activeStyleLabel} — click to switch`}
      >
        <img
          src={spiderLogo}
          alt=""
          aria-hidden="true"
          className="theme-style-spider-icon h-7 w-7 object-contain"
        />
        <img
          src={spiderHeroPop}
          alt=""
          aria-hidden="true"
          className="theme-style-avatar"
        />
      </button>

      <div className="intro-stage-grid">
        <div className="intro-left-col">
          <div className="intro-meta-row">
            <div className="intro-status-pill">
              <span className="intro-status-dot" aria-hidden="true" />
              <span className="intro-status-copy">
                Frontend Dev at <strong>Resolute Solutions</strong>
              </span>
              <img
                src={resoluteLogo}
                alt="Resolute Solutions logo"
                className="h-5 w-5 rounded-full object-contain"
              />
            </div>

            <button
              type="button"
              onClick={onThemeStyleChange}
              className="intro-suit-pill"
              aria-label={`Active suit ${activeStyleLabel}. Click to swap theme`}
            >
              <MdBolt aria-hidden="true" />
              <span>SUIT // {activeStyleLabel}</span>
              <small>SWAP ↻</small>
            </button>
          </div>

          <div className="intro-headline-block">
            <p className="intro-eyebrow">
              <span>00 // PORTFOLIO</span>
              <span aria-hidden="true">·</span>
              <span>BLR, IN</span>
              <span aria-hidden="true">·</span>
              <span>SHIPPING DAILY</span>
            </p>

            <h1 className="intro-title">
              <span className="intro-line-mask">
                <span className="intro-line" style={{ "--line-delay": "0ms" } as React.CSSProperties}>
                  Hi, I&apos;m <span className="intro-name-accent">Abhinav</span>.
                </span>
              </span>
              <span className="intro-line-mask">
                <span className="intro-line" style={{ "--line-delay": "90ms" } as React.CSSProperties}>
                  Coder that Designs,
                </span>
              </span>
              <span className="intro-line-mask">
                <span className="intro-line intro-line--sub" style={{ "--line-delay": "180ms" } as React.CSSProperties}>
                  Builds Pipelines
                  <span className="intro-sticker" aria-hidden="true">
                    CODE × UI × OPS
                  </span>
                </span>
              </span>
            </h1>

            <p className="intro-lead">
              Tactile web interfaces, zero-fluff automation flows, Web3 builds, and CI/CD runners — crafted with kinetic energy.
            </p>
          </div>

          <nav className="intro-socials" aria-label="Social and resume links">
            <a
              href="https://www.linkedin.com/in/abhinav-tiwari-945093232/"
              target="_blank"
              rel="noopener noreferrer"
              className="intro-social-chip shery-magnet"
            >
              <FaLinkedin aria-hidden="true" />
              <span>LinkedIn</span>
              <MdArrowOutward className="intro-social-arrow" aria-hidden="true" />
            </a>
            <a
              href="https://github.com/Avhinaw"
              target="_blank"
              rel="noopener noreferrer"
              className="intro-social-chip shery-magnet"
            >
              <FaGithub aria-hidden="true" />
              <span>GitHub</span>
              <MdArrowOutward className="intro-social-arrow" aria-hidden="true" />
            </a>
            <a
              href="mailto:avhinaaw@gmail.com"
              target="_blank"
              rel="noopener noreferrer"
              className="intro-social-chip shery-magnet"
            >
              <SiMailtrap aria-hidden="true" />
              <span>Email</span>
              <MdArrowOutward className="intro-social-arrow" aria-hidden="true" />
            </a>
            <a
              href="https://drive.google.com/file/d/1TyevSrtqwozTGnyo1FLJQhrcgQcMLyZP/view?usp=sharing"
              target="_blank"
              rel="noopener noreferrer"
              className="intro-social-chip intro-social-chip--accent shery-magnet"
            >
              <SiGoogledocs aria-hidden="true" />
              <span>Resume</span>
              <MdArrowOutward className="intro-social-arrow" aria-hidden="true" />
            </a>
          </nav>
        </div>

        <HeroCharacters />
      </div>

      <div className="hero-marquee" aria-hidden="true">
        <div className="hero-marquee-track">
          {[0, 1].map((dup) => (
            <div className="hero-marquee-group" key={dup}>
              {marqueeItems.map((item, idx) => (
                <span className="hero-marquee-item" key={`${dup}-${item}`}>
                  <span className={idx % 2 === 0 ? "is-solid" : "is-outline"}>{item}</span>
                  <i>✦</i>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </header>
  );
};

export default Intro;
