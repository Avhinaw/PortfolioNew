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
    role: "TYPING",
    caption: "fast hands",
    reaction: "TAP",
  },
  {
    id: "glaring",
    src: glaringCatGif,
    role: "STARING",
    caption: "quiet focus",
    reaction: "HMM",
  },
  {
    id: "crunchy",
    src: crunchyCatGif,
    role: "SNACK",
    caption: "crunch break",
    reaction: "CRUNCH",
  },
  {
    id: "thumbs",
    src: catThumbsUpGif,
    role: "APPROVE",
    caption: "good to go",
    reaction: "OK",
  },
  {
    id: "beatbox",
    src: beatboxingCatGif,
    role: "AUDIO",
    caption: "on beat",
    reaction: "PLAY",
  },
  {
    id: "like",
    src: catLikeGif,
    role: "LIKED",
    caption: "approved",
    reaction: "+1",
  },
  {
    id: "flowers",
    src: catFlowersGif,
    role: "FLOWERS",
    caption: "for you",
    reaction: "THANKS",
  },
  {
    id: "cute",
    src: catCuteGif,
    role: "CHILL",
    caption: "taking it slow",
    reaction: "MEOW",
  },
  {
    id: "whiskers",
    src: whiskersCatGif,
    role: "WATCHING",
    caption: "keeping an eye out",
    reaction: "HI",
  },
  {
    id: "happi",
    src: happySpinCatGif,
    role: "HAPPY",
    caption: "spinning around",
    reaction: "YAY",
  },
];

const CatCouncil = () => {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [poppedId, setPoppedId] = useState<string | null>(null);

  const patCat = (id: string) => {
    setCounts((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    setPoppedId(id);
    window.setTimeout(() => {
      setPoppedId((cur) => (cur === id ? null : cur));
    }, 650);
  };

  const patAll = () => {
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

  const totalPats = Object.values(counts).reduce((sum, n) => sum + n, 0);

  return (
    <section className="cat-council reveal-section" aria-labelledby="cat-council-title">
      <div className="cat-council-heading">
        <div>
          <h2 id="cat-council-title">Cat council</h2>
        </div>
        <button type="button" className="cat-council-pet-btn" onClick={patAll}>
          <span>PET ALL</span>
          <strong>{totalPats}</strong>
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
              onClick={() => patCat(cat.id)}
              aria-label={`${cat.role}: ${cat.caption}. Clicked ${count} times.`}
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
