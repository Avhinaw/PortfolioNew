import { useState } from "react";
import beatboxingCatGif from "../assets/gifs/beatboxing-cat-cat.gif";
import catCuteGif from "../assets/gifs/cat-cute.gif";
import catFlowersGif from "../assets/gifs/cat-flowers-cat-flower.gif";
import catLikeGif from "../assets/gifs/cat-like.gif";
import catThumbsUpGif from "../assets/gifs/cat-thumbs-up.gif";
import crunchyCatGif from "../assets/gifs/crunchy-cat.gif";
import glaringCatGif from "../assets/gifs/glaring-cat.gif";
import typingFastGif from "../assets/gifs/typing-fast.gif";
import whiskersCatGif from "../assets/gifs/whiskers-mr-whiskers.gif";
import happySpinCatGif from "../assets/gifs/хаппи-happy-cat.gif";

type CatMember = {
  id: string;
  src: string;
  role: string;
  caption: string;
  reaction: string;
};

const councilCats: CatMember[] = [
  {
    id: "typing",
    src: typingFastGif,
    role: "3AM HOTFIX",
    caption: "pushing straight to main",
    reaction: "420 WPM!",
  },
  {
    id: "glaring",
    src: glaringCatGif,
    role: "PR REVIEWER",
    caption: "saw your console.log(1)",
    reaction: "FIX IT.",
  },
  {
    id: "crunchy",
    src: crunchyCatGif,
    role: "RAM EATER",
    caption: "chrome tab #47 tastes crisp",
    reaction: "CRUNCH!",
  },
  {
    id: "thumbs",
    src: catThumbsUpGif,
    role: "LGTM BOT",
    caption: "didn't read diff, approved",
    reaction: "APPROVED!",
  },
  {
    id: "beatbox",
    src: beatboxingCatGif,
    role: "STANDUP DJ",
    caption: "mic unmuted by mistake",
    reaction: "BOOM TSS",
  },
  {
    id: "like",
    src: catLikeGif,
    role: "HYPE CREW",
    caption: "dropping a free like",
    reaction: "+1 VIBE",
  },
  {
    id: "flowers",
    src: catFlowersGif,
    role: "CLIENT OPS",
    caption: "pls merge this PR",
    reaction: "THANK U!",
  },
  {
    id: "cute",
    src: catCuteGif,
    role: "INTERN",
    caption: "happy to be in prod",
    reaction: "MEOW :3",
  },
  {
    id: "whiskers",
    src: whiskersCatGif,
    role: "DEVTOOLS",
    caption: "watching u inspect element",
    reaction: "I SEE U",
  },
  {
    id: "happi",
    src: happySpinCatGif,
    role: "CI PASSED",
    caption: "zero errors on first try",
    reaction: "HAPPI!!",
  },
];

const CatCouncil = () => {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [poppedId, setPoppedId] = useState<string | null>(null);

  const boopCat = (id: string) => {
    setCounts((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    setPoppedId(id);
    window.setTimeout(() => {
      setPoppedId((cur) => (cur === id ? null : cur));
    }, 650);
  };

  const boopAll = () => {
    setCounts((prev) => {
      const next = { ...prev };
      councilCats.forEach((cat) => {
        next[cat.id] = (next[cat.id] ?? 0) + 1;
      });
      return next;
    });
    setPoppedId("all");
    window.setTimeout(() => {
      setPoppedId((cur) => (cur === "all" ? null : cur));
    }, 650);
  };

  const totalBoops = Object.values(counts).reduce((sum, n) => sum + n, 0);

  return (
    <section className="cat-council reveal-section" aria-labelledby="cat-council-title">
      <div className="cat-council-heading">
        <div>
          <p className="cat-council-kicker">04 // CAT COUNCIL AUDIT</p>
          <h2 id="cat-council-title">They reviewed the site</h2>
          <p className="cat-council-sub">Click any cat to boop them (or pet the entire engineering team).</p>
        </div>
        <button type="button" className="cat-council-pet-btn" onClick={boopAll}>
          <span>PET ALL CATS</span>
          <strong>{totalBoops} BOOPS</strong>
        </button>
      </div>

      <div className="cat-council-grid">
        {councilCats.map((cat) => {
          const count = counts[cat.id] ?? 0;
          const isPopped = poppedId === cat.id || poppedId === "all";
          return (
            <button
              key={cat.id}
              type="button"
              className={`cat-council-card ${isPopped ? "is-popped" : ""}`}
              onClick={() => boopCat(cat.id)}
              aria-label={`${cat.role}: ${cat.caption}. Booped ${count} times.`}
            >
              {isPopped && <span className="cat-council-pop">{cat.reaction}</span>}
              <div className="cat-council-media">
                <img src={cat.src} alt={cat.caption} loading="lazy" />
              </div>
              <div className="cat-council-copy">
                <div className="cat-council-role-row">
                  <small>{cat.role}</small>
                  {count > 0 && <b>×{count}</b>}
                </div>
                <p>{cat.caption}</p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default CatCouncil;
