import { useEffect } from "react";
import catFlowersGif from "../assets/gifs/cat-flowers-cat-flower.gif";

type LoadingScreenProps = {
  onComplete: () => void;
};

const LoadingScreen = ({ onComplete }: LoadingScreenProps) => {
  useEffect(() => {
    const fallback = window.setTimeout(onComplete, 2600);
    return () => window.clearTimeout(fallback);
  }, [onComplete]);

  return (
    <div className="loading-screen" role="status" aria-live="polite">
      <div className="loading-screen-orbit" aria-hidden="true" />
      <img
        src={catFlowersGif}
        alt=""
        aria-hidden="true"
        className="loading-screen-cat"
        onLoad={onComplete}
      />
      <div className="loading-screen-copy">
        <span>Connecting the web</span>
        <span className="loading-screen-dots" aria-hidden="true">...</span>
      </div>
    </div>
  );
};

export default LoadingScreen;
