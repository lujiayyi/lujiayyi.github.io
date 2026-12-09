import React, { createContext, useContext, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";

const EntryTransition = createContext(null);
const ease = "cubic-bezier(.22,.72,.18,1)";

export function EntryTransitionProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const origin = useRef(null);
  const overlay = useRef(null);
  const running = useRef(false);
  const [entry, setEntry] = useState(null);

  async function open(event, to, title) {
    if (event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;

    const cover = event.currentTarget.querySelector("[data-entry-cover]");
    const from = { key: location.key, top: window.scrollY, to };
    const hash = window.location.hash;
    if (running.current) {
      event.preventDefault();
      return;
    }
    origin.current = from;
    event.preventDefault();
    if (!cover || typeof cover.animate !== "function" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      navigate(to, { state: { entryFrom: from.key } });
      return;
    }

    running.current = true;

    const rect = cover.getBoundingClientRect();
    const background = getComputedStyle(cover).backgroundColor;
    const coverImage = cover.querySelector("img");
    const image = coverImage?.currentSrc || coverImage?.src;
    const width = Math.min(350, window.innerWidth * 0.7, window.innerHeight * 0.49);
    const height = width * 1.35;
    const left = (window.innerWidth - width) / 2;
    const top = (window.innerHeight - height) / 2;
    const start = `translate(${rect.left - left}px, ${rect.top - top}px) scale(${rect.width / width}, ${rect.height / height})`;

    const previousOpacity = cover.style.opacity;
    try {
      flushSync(() => setEntry({
        background, image, title, width, height, left, top,
        label: cover.dataset.entryLabel,
        opening: cover.dataset.entryOpening,
      }));
      cover.style.opacity = "0";
      const panel = overlay.current;
      const frame = panel.firstElementChild;
      const lift = panel.animate(
        [{ transform: start }, { transform: "translate(0, 0) scale(1)" }],
        { duration: 425, easing: ease, fill: "forwards" }
      );
      frame.animate(
        [{ transform: "rotateY(0deg)" }, { transform: "rotateY(-180deg)" }],
        { duration: 400, delay: 65, easing: ease, fill: "forwards" }
      );
      await lift.finished;
      const spread = panel.animate([
        { transform: "translate(0, 0) scale(1)" },
        { transform: `translate(${-left - 2}px, ${-top - 2}px) scale(${(window.innerWidth + 4) / width}, ${(window.innerHeight + 4) / height})` },
      ], { duration: 260, easing: ease, fill: "forwards" });
      await spread.finished;
    } finally {
      try {
        // The URL may have changed while the transition was playing.
        if (window.location.hash === hash) {
          flushSync(() => navigate(to, { state: { entryFrom: from.key } }));
        }
        if (overlay.current) {
          await overlay.current.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 250, easing: "ease-out", fill: "forwards",
          }).finished.catch(() => {});
        }
      } finally {
        cover.style.opacity = previousOpacity;
        setEntry(null);
        running.current = false;
      }
    }
  }

  return (
    <EntryTransition.Provider value={{ open: (event, to, title) => { void open(event, to, title).catch(() => {}); }, origin }}>
      {children}
      {entry && createPortal(
        <div className="entry-transition-layer">
          <span className="entry-transition-status" role="status">{entry.opening}</span>
          <div
            className="entry-transition-panel"
            aria-hidden="true"
            ref={overlay}
            style={{
              "--entry-paper": entry.background,
              width: entry.width, height: entry.height, left: entry.left, top: entry.top,
            }}
          >
            <div className="entry-transition-sheet">
              <div className="entry-transition-face entry-transition-front">
                <small>{entry.label}</small>
                {entry.image && <img src={entry.image} alt="" />}
                <strong>{entry.title}</strong>
              </div>
              <div className="entry-transition-face entry-transition-back" />
            </div>
          </div>
        </div>,
        document.body
      )}
    </EntryTransition.Provider>
  );
}

export function useEntryTransition() {
  return useContext(EntryTransition);
}

export function EntryBackLink({ to, children }) {
  const { origin } = useEntryTransition();
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <Link to={to} className="back-link" onClick={(event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
          !location.state?.entryFrom || origin.current?.key !== location.state.entryFrom ||
          origin.current?.to !== location.pathname) return;
      event.preventDefault();
      navigate(-1);
    }}>
      {children}
    </Link>
  );
}
