import { useState } from "react";
import { skillMapNodes } from "../data/SkillMap";
import loveCatGif from "../assets/gifs/elgatitolover-elgatitoloves.gif";
import glaringCatGif from "../assets/gifs/glaring-cat.gif";
import catThumbsUpGif from "../assets/gifs/cat-thumbs-up.gif";
import happySpinCatGif from "../assets/gifs/хаппи-happy-cat.gif";
import SkillRibbons3D, { type RibbonFormation } from "./SkillRibbons3D";

type SpideyTrackerProps = {
  activeSkillId: string;
  trackedSkillIds: string[];
  onSelectSkill: (id: string) => void;
};

const nodeById = new Map(skillMapNodes.map((node) => [node.id, node]));

const FORMATIONS: Array<{ id: RibbonFormation; label: string }> = [
  { id: "orbit", label: "ORBIT" },
  { id: "helix", label: "HELIX" },
  { id: "chain", label: "CHAIN" },
];

const SpideyTracker = ({ activeSkillId, trackedSkillIds, onSelectSkill }: SpideyTrackerProps) => {
  const [formation, setFormation] = useState<RibbonFormation>("orbit");
  const activeIdx = Math.max(
    0,
    skillMapNodes.findIndex((node) => node.id === activeSkillId),
  );
  const activeSkill = nodeById.get(activeSkillId) ?? skillMapNodes[0];
  const prevSkill = skillMapNodes[(activeIdx - 1 + skillMapNodes.length) % skillMapNodes.length];
  const nextSkill = skillMapNodes[(activeIdx + 1) % skillMapNodes.length];
  const nextUntracked =
    skillMapNodes.find((node) => !trackedSkillIds.includes(node.id)) ?? nextSkill;
  const progress = Math.round((trackedSkillIds.length / skillMapNodes.length) * 100);

  const moodCat =
    progress >= 100
      ? { src: happySpinCatGif, alt: "Happy spinning cat celebrating 100% skills tracked", label: "100% CERTIFIED!" }
      : progress >= 50
        ? { src: catThumbsUpGif, alt: "Cat giving thumbs up", label: "RESPECTABLE" }
        : { src: glaringCatGif, alt: "Cat glaring suspiciously", label: "ONLY THIS MUCH? SUS" };

  return (
    <section className="spidey-tracker spidey-tracker--poster" aria-labelledby="spidey-tracker-title">
      <div className="spidey-tracker-heading">
        <div>
          <p className="spidey-tracker-kicker">03 // KINETIC SKILL MATRIX</p>
          <h2 id="spidey-tracker-title">Skill Tracker</h2>
        </div>
        <div className="spidey-tracker-meta">
          <div className="spidey-mood-badge">
            <img src={moodCat.src} alt={moodCat.alt} className="spidey-mood-gif" />
            <span>{moodCat.label}</span>
          </div>
          <img
            src={loveCatGif}
            alt="Cat cheering for tracked skills"
            className="spidey-love-gif"
          />
          <div className="spidey-tracker-progress" aria-label={`${trackedSkillIds.length} of ${skillMapNodes.length} skills tracked`}>
            <strong>{progress}%</strong>
            <span>tracked</span>
          </div>
        </div>
      </div>

      <div className="spidey-poster-grid">
        <div className="spidey-map spidey-map--3d" aria-label="Interactive 3D kinetic skill ribbon poster">
          <div className="spidey-poster-topbar">
            <div className="spidey-formation-tabs" role="tablist" aria-label="3D ribbon formation">
              {FORMATIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={formation === item.id}
                  className={`spidey-formation-tab ${formation === item.id ? "is-active" : ""}`}
                  onClick={() => setFormation(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <span className="spidey-poster-edition">
              {String(activeIdx + 1).padStart(2, "0")} / {String(skillMapNodes.length).padStart(2, "0")}
            </span>
          </div>

          <SkillRibbons3D
            skills={skillMapNodes}
            activeSkill={activeSkill}
            trackedCount={trackedSkillIds.length}
            formation={formation}
            onSelectSkill={onSelectSkill}
          />

          <div className="spidey-poster-bottombar">
            <span className="spidey-poster-meta-tag">
              DRAG TO ORBIT · CLICK RIBBON TO CYCLE
            </span>
            <div className="spidey-poster-arrows">
              <button
                type="button"
                className="spidey-poster-step"
                onClick={() => onSelectSkill(prevSkill.id)}
                aria-label={`Previous skill: ${prevSkill.label}`}
              >
                ← {prevSkill.label}
              </button>
              <button
                type="button"
                className="spidey-poster-step is-primary"
                onClick={() => onSelectSkill(nextUntracked.id)}
                aria-label={`Next skill: ${nextUntracked.label}`}
              >
                {nextUntracked.label} →
              </button>
            </div>
          </div>
        </div>

        <aside className="spidey-tracker-detail" aria-live="polite">
          <div className="spidey-detail-topline">
            <span>{activeSkill.group}</span>
            <span>{activeSkill.level}% signal</span>
          </div>
          <h3>{activeSkill.label}</h3>
          <p>{activeSkill.blurb}</p>
          <div className="spidey-skill-meter" aria-label={`${activeSkill.level}% proficiency`}>
            <i style={{ width: `${activeSkill.level}%` }} />
          </div>
          <div className="spidey-tool-list">
            {activeSkill.tools.map((tool) => <span key={tool}>{tool}</span>)}
          </div>
          <div className="spidey-evidence">
            <small>EVIDENCE</small>
            <strong>{activeSkill.evidence}</strong>
          </div>
          <button
            type="button"
            className="spidey-next-button"
            onClick={() => onSelectSkill(nextUntracked.id)}
          >
            <span>Track next signal</span>
            <strong>{nextUntracked.label} ↗</strong>
          </button>
        </aside>
      </div>
    </section>
  );
};

export default SpideyTracker;
