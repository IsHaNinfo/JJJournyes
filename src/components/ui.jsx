import { useEffect, useRef, useState } from "react";
import { useData } from "../lib/data.jsx";
import { Icon, WaIcon } from "../lib/icons.jsx";

const DEFAULT_SIZES = "(max-width:640px) 100vw, (max-width:1024px) 50vw, 33vw";

/* Photo with a shimmer while loading and a fallback if it fails ("ph" styles in style.css) */
export function Img({ k, alt = "", className = "", sizes = DEFAULT_SIZES, eager = false, ...rest }) {
  const { srcOf, srcset } = useData();
  const src = srcOf(k, 960);
  const [state, setState] = useState("");
  const ref = useRef(null);
  useEffect(() => {
    setState("");
    const im = ref.current;
    if (im && im.complete) setState(im.naturalWidth ? "loaded" : "err");
  }, [src]);
  return (
    <div className={`ph ${className} ${state}`.replace(/\s+/g, " ").trim()} {...rest}>
      <img ref={ref} src={src} srcSet={srcset(k)} sizes={sizes} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async"
        onLoad={() => setState("loaded")} onError={() => setState("err")} />
    </div>
  );
}

/* "Ask for price on WhatsApp" - prices are never shown on the website */
export function PriceLink({ name, className = "" }) {
  const { waLink, priceMsg } = useData();
  return (
    <a className={`price-ask ${className}`.trim()} href={waLink(priceMsg(name))} target="_blank" rel="noopener" aria-label={`Ask the price of ${name} on WhatsApp`}>
      <WaIcon /><span>Ask for price on WhatsApp</span><Icon n="arrow" />
    </a>
  );
}

/* Page title and description for search engines and browser tabs */
export function usePage(title, description) {
  useEffect(() => {
    if (title) document.title = title;
    const md = document.querySelector('meta[name="description"]');
    if (md && description) md.setAttribute("content", description);
  }, [title, description]);
}

/* Fade-in on scroll for every element with class "reveal", including ones added later */
export function useRevealObserver() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) {
      const show = () => document.querySelectorAll(".reveal").forEach(el => el.classList.add("in"));
      show(); const mo = new MutationObserver(show); mo.observe(document.body, { childList: true, subtree: true });
      return () => mo.disconnect();
    }
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { threshold: 0.08, rootMargin: "0px 0px -40px 0px" });
    // Each observer keeps its own list (React may run this effect twice in development)
    const watched = new WeakSet();
    const scan = () => document.querySelectorAll(".reveal:not(.in)").forEach(el => { if (!watched.has(el)) { watched.add(el); io.observe(el); } });
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, []);
}

/* Filter chips (tour packages, destinations) */
export function Chips({ items, value, onChange, label, format = x => x }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {items.map(c => (
        <button key={c} className={`chip${c === value ? " active" : ""}`} aria-pressed={c === value} onClick={() => onChange(c)}>{format(c)}</button>
      ))}
    </div>
  );
}
