/* Website content: loaded at runtime from public/data/*.json so the admin page
   can publish changes without rebuilding the site.
   ?preview=1 shows the admin's unpublished draft (stored in this browser). */
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { idbGet } from "./idb.js";

const DataCtx = createContext(null);
export const BASE = import.meta.env.BASE_URL;           // "/" by default
export const asset = p => (/^(https?:|blob:|data:)/.test(p) ? p : BASE + String(p).replace(/^\//, ""));

async function getJSON(name) {
  const r = await fetch(`${BASE}data/${name}.json`, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${name}.json: ${r.status}`);
  return r.json();
}

// Each page's text has its own file in data/pages/
export const PAGES = ["common", "home", "about", "vehicles", "tours", "destinations", "contact", "credits", "reviews"];

// Tour package photos edited in the admin: { packageId: { img, gallery } }
export const withPkPhotos = (packages, map) => !map ? packages
  : packages.map(p => map[p.id] ? { ...p, img: map[p.id].img, gallery: [...(map[p.id].gallery || [])] } : p);

export async function loadPublished() {
  const [site, dest, tours, reviews, photos, vehicles, ...pages] = await Promise.all(
    ["site", "destinations", "tours", "reviews", "photos", "vehicles", ...PAGES.map(p => "pages/" + p)].map(getJSON));
  return {
    site, photos: photos.photos, gallery: photos.gallery, hero: photos.hero, activities: photos.activities || [], vehicles: vehicles.vehicles,
    destinations: dest.destinations || [], destinationGroups: dest.groups || {}, tripStarts: dest.tripStarts || [],
    packages: tours.packages || [], toursHelp: tours._help, reviews: reviews.reviews || [], reviewsHelp: reviews._help,
    pages: Object.fromEntries(PAGES.map((p, i) => [p, pages[i]])),
  };
}

export function DataProvider({ children }) {
  const [state, setState] = useState({ status: "loading" });
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await loadPublished();
        let preview = false, files = {};
        if (new URLSearchParams(location.search).has("preview")) {
          try {
            const d = await idbGet("draft");
            if (d && Array.isArray(d.vehicles)) {
              preview = true;
              data.vehicles = d.vehicles;
              if (d.photos) data.photos = d.photos;
              if (d.gallery) data.gallery = d.gallery;
              if (d.hero) data.hero = d.hero;
              if (d.activities) data.activities = d.activities;
              if (Array.isArray(d.reviews)) data.reviews = d.reviews;
              if (d.pkPhotos) data.packages = withPkPhotos(data.packages, d.pkPhotos);
              Object.entries(d.files || {}).forEach(([p, blob]) => { files[p] = URL.createObjectURL(blob); });
            }
          } catch { /* no draft available */ }
        }
        if (alive) setState({ status: "ready", data, preview, files });
      } catch (e) {
        console.error(e);
        if (alive) setState({ status: "error", error: e });
      }
    })();
    return () => { alive = false; };
  }, []);
  return <DataCtx.Provider value={state}>{children}</DataCtx.Provider>;
}

export const useLoad = () => useContext(DataCtx);

/* Everything components need: content plus helpers for photos and WhatsApp. */
export function useData() {
  const { data, preview, files } = useContext(DataCtx);
  return useMemo(() => {
    const S = data.site, P = data.photos;
    const photo = key => P[key] || { src: key, title: "" };
    const srcOf = (key, w) => {
      const s = photo(key).src || "";
      if (files[s]) return files[s];
      if (w && /\/thumb\/.+\/1280px-/.test(s)) return s.replace("/1280px-", `/${w}px-`);
      return asset(s);
    };
    const srcset = key => {
      const s = photo(key).src || "";
      return /\/thumb\/.+\/1280px-/.test(s) && !files[s] ? `${srcOf(key, 500)} 500w, ${srcOf(key, 960)} 960w, ${s} 1280w` : undefined;
    };
    const bg = (key, w = 1280) => ({ backgroundImage: `url("${srcOf(key, w)}")` });
    const waLink = text => `https://wa.me/${S.whatsapp}${text ? "?text=" + encodeURIComponent(text) : ""}`;
    return {
      ...data, S, preview, photo, srcOf, srcset, bg, waLink,
      quickMsg: what => `Hello JJ Journeys! I'm interested in: ${what}. Could you please share more details?`,
      priceMsg: name => `Hello JJ Journeys, I would like to know the price for the ${name}. Please send me the rates and availability.`,
      tourMsg: p => `Hello JJ Journeys! I am interested in the *${p.title}* package (${p.duration}). Could you please send me more details and availability?`,
      customizeMsg: p => `Hello JJ Journeys! I would like to customise the *${p.title}* package.\n\n*Travel dates:* \n*Number of travellers:* \n*Places to add or change:* `,
      customTourMsg: () => "Hello JJ Journeys! I would like to plan a customised Sri Lanka tour.\n\n*Travel dates:* \n*Number of travellers:* \n*Places I would like to visit:* \n*Special requests:* ",
      vehicleMsg: v => `Hello JJ Journeys, I am interested in booking the ${v.name}. Please provide availability and rental details.`,
      tel: `tel:${S.phone || "+" + S.whatsapp}`,
      phoneText: S.phoneDisplay || S.whatsappDisplay,
    };
  }, [data, preview, files]);
}

/* Text of one page (data/pages/<name>.json) plus the shared parts (common.json) */
export function usePageText(name) {
  const { pages } = useContext(DataCtx).data;
  return { ...(pages[name] || {}), common: pages.common || {} };
}

/* Text from the content files: *italic* and **bold** */
export function Rich({ text }) {
  if (!text) return null;
  return String(text).split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).map((part, i) =>
    part.startsWith("**") ? <b key={i}>{part.slice(2, -2)}</b> : part.startsWith("*") && part.length > 2 ? <em key={i}>{part.slice(1, -1)}</em> : part);
}
