import { useEffect } from "react";
import { MdClose } from "react-icons/md";
import { useBlackholePresence } from "../hooks/useBlackholePresence";
import TrainspottingGame from "./TrainspottingGame";
import crunchyCatGif from "../assets/gifs/crunchy-cat.gif";

type GameModalProps = {
  isOpen: boolean;
  onClose: () => void;
};

const GameModal = ({ isOpen, onClose }: GameModalProps) => {
  useEffect(() => {
    if (!isOpen) return;
    document.body.classList.add("game-modal-open");
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.classList.remove("game-modal-open");
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  const { shouldRender, isClosing } = useBlackholePresence(isOpen);

  if (!shouldRender) return null;

  return (
    <div
      className={`game-modal-backdrop blackhole-backdrop ${isClosing ? "is-closing" : ""}`}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isClosing) onClose();
      }}
    >
      <section className="game-modal trainspotting-modal blackhole-content" role="dialog" aria-modal="true" aria-labelledby="game-modal-title">
        <div className="game-modal-heading float-right">
          <span className="game-crunch-badge">
            <img src={crunchyCatGif} alt="Crunchy cat gaming" />
            <span>CRUNCH TIME</span>
          </span>
          <button type="button" className="game-modal-close" onClick={onClose} aria-label="Close game">
            <MdClose aria-hidden="true" />
          </button>
        </div>
        <TrainspottingGame />
      </section>
    </div>
  );
};

export default GameModal;
