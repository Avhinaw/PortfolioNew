import { MdArrowOutward } from "react-icons/md";
import { FaGithub } from "react-icons/fa6";

type ProjectBoxProps = {
  index: number;
  total: number;
  title: string;
  desc: string;
  img: string;
  github: string;
  site: string;
};

const ProjectBox = ({
  index,
  total,
  title,
  desc,
  img,
  github,
  site,
}: ProjectBoxProps) => {
  const formattedIndex = String(index + 1).padStart(2, "0");
  const formattedTotal = String(total).padStart(2, "0");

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
      >
        <div className="project-box-media">
          <img
            src={img}
            alt={`${title} project preview`}
            decoding="async"
            className="project-box-img w-full object-cover brightness-[45%] transition duration-500 group-hover:scale-105 group-hover:brightness-[78%] group-focus-visible:brightness-[78%]"
          />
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
