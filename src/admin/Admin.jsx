/* =========================================================
   JJ Journeys - Website admin (React version)
   Edits are kept as a draft in this browser (IndexedDB "jj-admin").
   "Publish" produces data/vehicles.json, data/photos.json and new photos
   (images/...), written straight into the website folder or as a ZIP.
   ========================================================= */
import { useEffect, useReducer, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { asset, loadPublished, withPkPhotos } from "../lib/data.jsx";
import { idbDel, idbGet, idbPut } from "../lib/idb.js";
import { usePage } from "../components/ui.jsx";
import { makeZip } from "./zip.js";
import "../styles/admin.css";

const clone = o => JSON.parse(JSON.stringify(o));
const FIELDS = ["id", "name", "model", "category", "available", "passengers", "luggage", "ac", "transmission", "fuel", "seating", "description", "purposes", "features", "destinations", "photos"];
const normalize = v => {
  const o = {};
  FIELDS.forEach(k => {
    if (k === "available") o[k] = v[k] !== false;
    else if (["purposes", "features", "destinations"].includes(k)) o[k] = (v[k] || []).map(s => String(s).trim()).filter(Boolean);
    else if (k === "photos") o[k] = (v.photos || []).filter(p => p && p.src).map(p => ({ src: p.src, type: p.type === "interior" ? "interior" : "exterior", view: p.view || "other", caption: (p.caption || "").trim() }));
    else o[k] = String(v[k] ?? "").trim();
  });
  return o;
};
const slug = s => String(s).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 40);
const VIEW_OPTS = [["front", "Front"], ["rear", "Rear"], ["side", "Side"], ["interior", "Interior"], ["other", "Other"]];
const CATS = ["Car", "Compact Car", "Hatchback", "Station Wagon", "Sedan", "SUV", "Van", "Mini Bus", "Luxury Car"];
const andList = arr => arr.length > 1 ? arr.slice(0, -1).join(", ") + " and " + arr[arr.length - 1] : arr.join("");
const stamp = () => new Date().toISOString().slice(0, 16).replace("T", " ");
const ACCEPT = "image/jpeg,image/png,image/webp,image/*";

// Photo spots in the pages, found in data/pages/*.json ("image" and "images" fields)
const PAGE_NAMES = { home: "Home page", about: "About Us page", vehicles: "Vehicles page", tours: "Tour Packages page", destinations: "Destinations page", contact: "Contact page", credits: "Photo Credits page", reviews: "Reviews page" };
// Vehicle photos are managed in the Vehicles tab, so they are never listed as page photos
function pageSlots(pages = {}, vehicles = []) {
  const carKeys = new Set(vehicles.flatMap(v => (v.photos || []).map(p => p && p.src)).filter(Boolean));
  const out = [];
  Object.entries(pages).forEach(([name, page]) => {
    if (name === "common" || !page) return;
    const where = PAGE_NAMES[name] || name + " page";
    Object.entries(page).forEach(([k, v]) => {
      if (!v || typeof v !== "object") return;
      const sec = k === "hero" ? "top banner" : k === "cta" ? "booking banner background" : `"${v.eyebrow || v.title || k}" section`;
      if (v.image) out.push([v.image, `${where}: ${sec}`]);
      (v.images || []).forEach((im, i) => { if (im && im.img) out.push([im.img, `${where}: ${sec}, ${i ? "small" : "large"} photo`]); });
    });
  });
  return out.filter(([k]) => !carKeys.has(k));
}
// Customer reviews (data/reviews.json). Empty optional fields are left out.
const REVIEW_FIELDS = ["id", "name", "country", "rating", "text", "photo", "added"];   // added = date the review was added (for "Newest first")
const newReviewId = () => "r-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const normReview = r => {
  const o = {};
  REVIEW_FIELDS.forEach(k => {
    if (k === "rating") o.rating = Math.max(1, Math.min(5, parseInt(r.rating, 10) || 5));
    else { const v = String(r[k] ?? "").trim(); if (v || k === "name" || k === "text") o[k] = v; }
  });
  return o;
};
// Every country (ISO 3166 codes), named in English by the browser; Sri Lanka first
const ISO = "AF AX AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BQ BA BW BR IO VG BN BG BF BI CV KH CM CA KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI XK KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF KP MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA KR SS ES BL SH KN LC MF PM VC SD SR SJ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UY VI UZ VU VA VE VN WF EH YE ZM ZW".split(" ");
const COUNTRIES = (() => {
  let names;
  try { const dn = new Intl.DisplayNames(["en"], { type: "region" }); names = ISO.map(c => dn.of(c)).filter(n => n && n !== "LK"); }
  catch { names = ["Australia", "Canada", "China", "France", "Germany", "India", "Italy", "Japan", "Maldives", "Netherlands", "Russia", "Switzerland", "United Kingdom", "United States"]; }
  return ["Sri Lanka", ...[...new Set(names)].filter(n => n !== "Sri Lanka").sort((a, b) => a.localeCompare(b))];
})();
const pkMap = pkgs => Object.fromEntries(pkgs.map(p => [p.id, { img: p.img, gallery: [...(p.gallery || [])] }]));
const keySlug = s => String(s).normalize("NFKD").replace(/\.[a-z0-9]+$/i, "").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").toLowerCase().slice(0, 40);

/* "Choose from Photo Library" window */
function PhotoPicker({ picker, photos, photoURL, onClose, onUpload }) {
  const [chosen, setChosen] = useState([]);
  const [q, setQ] = useState("");
  if (!picker) return null;
  const keys = Object.keys(photos).filter(k => !q || (k + " " + (photos[k].caption || "") + " " + (photos[k].title || "")).toLowerCase().includes(q.toLowerCase()));
  const toggle = k => setChosen(c => c.includes(k) ? c.filter(x => x !== k) : picker.multi ? [...c, k] : [k]);
  return (
    <div className="adm-dialog open" role="dialog" aria-modal="true" aria-label="Choose from Photo Library" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="box wide">
        <h3>Choose from Photo Library</h3>
        <p className="hint">{picker.title}. {picker.multi ? "You can choose several photos." : "Choose one photo."}</p>
        <div className="lib-bar">
          <input type="search" placeholder="Search photos by name or caption" value={q} onChange={e => setQ(e.target.value)} aria-label="Search photos" />
          <label className="btn btn-line btn-sm">Upload new<input type="file" accept={ACCEPT} multiple hidden onChange={async e => { const fl = e.target.files; if (fl.length) { const ks = await onUpload(fl); setChosen(c => picker.multi ? [...c, ...ks] : ks.slice(0, 1)); } e.target.value = ""; }} /></label>
        </div>
        <div className="pick-grid">{keys.map(k => (
          <button key={k} className={`pick-item${chosen.includes(k) ? " on" : ""}`} aria-pressed={chosen.includes(k)} onClick={() => toggle(k)} title={k}>
            <img src={photoURL(k, true)} alt="" loading="lazy" /><span>{photos[k].caption || k}</span>
            {chosen.includes(k) && <i className="tick">{picker.multi ? chosen.indexOf(k) + 1 : "✓"}</i>}
          </button>))}
          {!keys.length && <p style={{ color: "var(--muted)" }}>No photos match.</p>}
        </div>
        <div className="btn-row">
          <button className="btn btn-line" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={!chosen.length} onClick={() => { picker.onPick(chosen); onClose(); }}>{chosen.length > 1 ? `Use ${chosen.length} photos` : "Use photo"}</button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Photo resizing ---------- */
async function decode(file) {
  if (window.createImageBitmap) { try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { /* fall through */ } }
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => { res(im); URL.revokeObjectURL(u); };
    im.onerror = () => { rej(new Error("unsupported")); URL.revokeObjectURL(u); };
    im.src = u;
  });
}
async function resize(file) {
  const im = await decode(file);
  const w = im.width, h = im.height, k = Math.min(1, 1600 / Math.max(w, h));
  const c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const ctx = c.getContext("2d"); ctx.imageSmoothingQuality = "high"; ctx.drawImage(im, 0, 0, c.width, c.height);
  if (im.close) im.close();
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error("encode")), "image/jpeg", 0.84));
}
// Square crop for review photos (customer portraits)
async function resizeSquare(file, size = 480) {
  const im = await decode(file);
  const s = Math.min(im.width, im.height), out = Math.min(size, s);
  const c = document.createElement("canvas"); c.width = c.height = out;
  const ctx = c.getContext("2d"); ctx.imageSmoothingQuality = "high";
  ctx.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, out, out);
  if (im.close) im.close();
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error("encode")), "image/jpeg", 0.86));
}
const guessView = name => /interior|inside|seat|cabin|dash/i.test(name) ? "interior" : /rear|back/i.test(name) ? "rear" : /side/i.test(name) ? "side" : /front/i.test(name) ? "front" : "other";

const UploadIcon = () => <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" /></svg>;

function DropZone({ multi = true, title, text, onFiles }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  return (
    <label className={`drop${over ? " over" : ""}`} tabIndex={0}
      onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.current.click(); } }}
      onDragEnter={e => { e.preventDefault(); setOver(true); }} onDragOver={e => { e.preventDefault(); setOver(true); }}
      onDragLeave={e => { e.preventDefault(); setOver(false); }}
      onDrop={e => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) onFiles(e.dataTransfer.files); }}>
      <UploadIcon /><b>{title}</b> or drag them here<small>{text}</small>
      <input ref={input} type="file" accept={ACCEPT} multiple={multi} hidden onChange={e => { if (e.target.files.length) onFiles(e.target.files); e.target.value = ""; }} />
    </label>
  );
}
const ReplaceBtn = ({ onFile }) => (
  <label className="tbtn">Replace<input type="file" accept={ACCEPT} hidden onChange={e => { if (e.target.files.length) onFile(e.target.files[0]); e.target.value = ""; }} /></label>
);

export default function Admin() {
  usePage("Website Admin | JJ Journeys");
  const [, rerender] = useReducer(x => x + 1, 0);
  const R = useRef(null);                   // mutable admin state
  const [ready, setReady] = useState(false);
  const [loadErr, setLoadErr] = useState(null);
  const [mode, setModeState] = useState(location.hash === "#photos" ? "photos" : location.hash === "#library" ? "library" : location.hash === "#reviews" ? "reviews" : "vehicles");
  const [section, setSection] = useState("hero");
  const [saving, setSaving] = useState(false);
  const [toastS, setToastS] = useState(null);
  const [dlg, setDlg] = useState(null);     // "publish" | {done: jsx}
  const [progress, setProgress] = useState("");
  const [picker, setPicker] = useState(null);      // { title, multi, onPick(keys) }
  const [libFilter, setLibFilter] = useState("all");
  const [libQuery, setLibQuery] = useState("");
  const editorRef = useRef(null);
  const toastT = useRef(null), saveT = useRef(null), urlCache = useRef({}), ownN = useRef(0);

  const toast = (msg, err) => {
    setToastS({ msg, err }); clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToastS(null), err ? 6000 : 3000);
  };

  /* ---------- State helpers ---------- */
  const st = R.current;
  const freshDraft = () => ({ vehicles: clone(R.current.live), files: {}, photos: clone(R.current.liveSite.photos), gallery: clone(R.current.liveSite.gallery), hero: clone(R.current.liveSite.hero), activities: clone(R.current.liveSite.activities), pkPhotos: clone(R.current.livePk), reviews: clone(R.current.liveReviews) });
  const vehiclesDirty = () => JSON.stringify(R.current.draft.vehicles.map(normalize)) !== JSON.stringify(R.current.live);
  const siteDirty = () => ["photos", "gallery", "hero", "activities"].some(k => JSON.stringify(R.current.draft[k]) !== JSON.stringify(R.current.liveSite[k]));
  const pkDirty = () => JSON.stringify(R.current.draft.pkPhotos) !== JSON.stringify(R.current.livePk);
  const reviewsDirty = () => JSON.stringify(R.current.draft.reviews.map(normReview)) !== JSON.stringify(R.current.liveReviews);
  const isDirty = () => vehiclesDirty() || siteDirty() || pkDirty() || reviewsDirty();
  const save = now => {
    clearTimeout(saveT.current);
    const run = () => (isDirty() ? idbPut("draft", R.current.draft) : idbDel("draft"))
      .catch(e => toast("Could not save the draft: " + e.message, true)).then(() => setSaving(false));
    rerender();
    if (now) return run();
    setSaving(true);
    saveT.current = setTimeout(run, 350);
  };
  const usedPaths = () => { const d = R.current.draft; return new Set([...d.vehicles.flatMap(v => (v.photos || []).map(p => p.src)), ...Object.values(d.photos).map(p => p.src), ...d.reviews.map(r => r.photo).filter(Boolean)]); };
  const cleanupFiles = () => {
    const used = usedPaths(), d = R.current.draft, c = urlCache.current;
    Object.keys(d.files).forEach(k => { if (!used.has(k)) { delete d.files[k]; if (c[k]) { URL.revokeObjectURL(c[k]); delete c[k]; } } });
  };
  const photoURL = (src, small) => {
    const d = R.current.draft, s = d.photos[src] ? d.photos[src].src : src, c = urlCache.current;
    if (d.files[s]) return c[s] || (c[s] = URL.createObjectURL(d.files[s]));
    return small && /\/thumb\/.+\/1280px-/.test(s) ? s.replace("/1280px-", "/500px-") : asset(s);
  };
  const scrollToEditor = () => { if (innerWidth < 1024 && editorRef.current) editorRef.current.scrollIntoView({ behavior: "smooth" }); };

  /* ---------- Start ---------- */
  useEffect(() => {
    (async () => {
      let pub;
      try { pub = await loadPublished(); } catch (e) { setLoadErr(e.message); return; }
      R.current = {
        live: (pub.vehicles || []).map(normalize),
        liveSite: { photos: clone(pub.photos || {}), gallery: clone(pub.gallery || []), hero: clone(pub.hero || []), activities: clone(pub.activities || []) },
        DEST: pub.destinations || [], PKGS: pub.packages || [], PAGE_SLOTS: pageSlots(pub.pages, pub.vehicles || []),
        livePk: pkMap(pub.packages || []), toursHelp: pub.toursHelp,
        liveReviews: (pub.reviews || []).map(r => normReview({ ...r, id: r.id || newReviewId() })), reviewsHelp: pub.reviewsHelp,
      };
      R.current.draft = freshDraft();
      try {
        const d = await idbGet("draft");
        if (d && Array.isArray(d.vehicles)) {
          R.current.draft = Object.assign(freshDraft(), { vehicles: d.vehicles, files: d.files || {} },
            d.photos ? { photos: d.photos } : {}, d.gallery ? { gallery: d.gallery } : {}, d.hero ? { hero: d.hero } : {}, d.activities ? { activities: d.activities } : {});
          // Keep saved package photos only for packages that still exist
          if (Array.isArray(d.reviews)) R.current.draft.reviews = d.reviews;
          if (d.pkPhotos) Object.keys(R.current.draft.pkPhotos).forEach(id => { if (d.pkPhotos[id]) R.current.draft.pkPhotos[id] = d.pkPhotos[id]; });
          if (!isDirty()) { R.current.draft = freshDraft(); await idbDel("draft"); }
          else toast("Loaded your unpublished draft");
        }
      } catch {
        toast("This browser can't keep drafts, so changes will be lost if you close the page. Publish before leaving.", true);
      }
      R.current.sel = (R.current.draft.vehicles[0] || {}).id || null;
      R.current.selR = (R.current.draft.reviews[0] || {}).id || null;
      setReady(true);
    })();
  }, []);
  useEffect(() => {
    const k = e => { if (e.key === "Escape") setDlg(null); };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, []);
  useEffect(() => () => Object.values(urlCache.current).forEach(u => URL.revokeObjectURL(u)), []);

  if (loadErr) return <div className="load-error"><h1>The admin could not load the website data.</h1><p>{loadErr}</p></div>;
  if (!ready) return null;

  const draft = st.draft;
  const cur = () => draft.vehicles.find(v => v.id === st.sel);
  const setMode = m => { setModeState(m); history.replaceState(null, "", m === "vehicles" ? location.pathname : "#" + m); };
  const dirty = isDirty();

  /* ---------- Vehicles ---------- */
  const uniqueId = (base, self) => { let id = base, n = 2; while (draft.vehicles.some(v => v !== self && v.id === id)) id = `${base}-${n++}`; return id; };
  const addVehicle = () => {
    const v = normalize({ name: "", category: "", available: true, purposes: [], features: [], destinations: [], photos: [] });
    v.id = uniqueId("new-vehicle", v);
    draft.vehicles.push(v); st.sel = v.id; save();
    setTimeout(() => { const f = document.getElementById("f-name"); if (f) f.focus(); scrollToEditor(); }, 30);
  };
  const moveVehicle = (i, d) => {
    const j = i + d; if (j < 0 || j >= draft.vehicles.length) return;
    [draft.vehicles[i], draft.vehicles[j]] = [draft.vehicles[j], draft.vehicles[i]]; save();
  };
  const setField = (v, k, val) => {
    v[k] = val;
    if (k === "name" && !st.live.some(x => x.id === v.id)) { v.id = uniqueId(slug(val) || "vehicle", v); st.sel = v.id; }
    save();
  };
  const setList = (v, k, text, sep) => { v[k] = text.split(sep).map(s => s.trim()).filter(Boolean); v["_" + k] = text; save(); };
  const listText = (v, k, sep) => v["_" + k] ?? (v[k] || []).join(sep === "," ? ", " : "\n");
  const removeVehicle = v => {
    if (!confirm(`Remove "${v.name || "this vehicle"}"? It will disappear from the website when you publish. You can use "Discard Changes" to undo before publishing.`)) return;
    const i = draft.vehicles.indexOf(v);
    draft.vehicles.splice(i, 1); cleanupFiles();
    st.sel = (draft.vehicles[i] || draft.vehicles[i - 1] || {}).id || null;
    save(); toast("Vehicle removed (not published yet)");
  };
  const photoAct = (v, i, act) => {
    const ph = v.photos;
    if (act === "left" && i > 0) [ph[i - 1], ph[i]] = [ph[i], ph[i - 1]];
    if (act === "right" && i < ph.length - 1) [ph[i + 1], ph[i]] = [ph[i], ph[i + 1]];
    if (act === "main") ph.unshift(ph.splice(i, 1)[0]);
    if (act === "del") { if (!confirm("Delete this photo?")) return; ph.splice(i, 1); cleanupFiles(); }
    save();
  };
  const addVehiclePhotos = async files => {
    const v = cur(); if (!v) return;
    const list = [...files]; let ok = 0; const bad = [];
    for (let n = 0; n < list.length; n++) {
      const f = list[n];
      setProgress(`Processing photo ${n + 1} of ${list.length}...`);
      if (f.size > 30 * 1024 * 1024) { bad.push(`${f.name} (larger than 30 MB)`); continue; }
      try {
        const blob = await resize(f);
        const path = `images/vehicles/${v.id}-${Date.now().toString(36)}${n}.jpg`;
        draft.files[path] = blob;
        const view = guessView(f.name);
        v.photos = v.photos || [];
        v.photos.push({ src: path, type: view === "interior" ? "interior" : "exterior", view, caption: "" });
        ok++;
      } catch { bad.push(`${f.name} (this format can't be read here; use JPG or PNG)`); }
    }
    setProgress(ok ? `${ok} photo${ok > 1 ? "s" : ""} added. Set each photo's type and view below.` : "");
    if (bad.length) toast("Not added: " + bad.join(", "), true);
    save();
  };

  /* ---------- Website photos ---------- */
  const { DEST, PKGS, PAGE_SLOTS } = st;
  const SECTIONS = [
    ["hero", "Home slideshow", draft.hero.length + " slides"],
    ["gallery", "Home photo gallery", draft.gallery.length + " photos"],
    ["activities", "Activities collage", draft.activities.length + " photos"],
    ["pages", "Page banners & photos", new Set(PAGE_SLOTS.map(s => s[0])).size + " photos"],
    ["destinations", "Destinations", DEST.length + " photos"],
    ["packages", "Tour packages", PKGS.reduce((n, p) => n + 1 + ((draft.pkPhotos[p.id] || {}).gallery || []).length, 0) + " photos"],
  ];
  const uses = key => {
    const u = [];
    PAGE_SLOTS.forEach(([k, l]) => { if (k === key) u.push(l); });
    draft.hero.forEach((h, i) => { if (h.img === key) u.push(`Home slideshow (slide ${i + 1})`); });
    if (draft.gallery.includes(key)) u.push("Home photo gallery");
    draft.activities.forEach(a => { if (a.img === key) u.push("Activities collage: " + (a.title || "untitled")); });
    DEST.forEach(d => { if (d.img === key) u.push("Destination: " + d.name); });
    PKGS.forEach(p => { const m = draft.pkPhotos[p.id] || {}; if (m.img === key) u.push("Tour package: " + p.title + " (main photo)"); else if ((m.gallery || []).includes(key)) u.push("Tour package: " + p.title); });
    draft.vehicles.forEach(v => { if ((v.photos || []).some(p => p.src === key)) u.push("Vehicle: " + (v.name || "untitled")); });
    return [...new Set(u)];
  };
  const isChanged = key => JSON.stringify(draft.photos[key]) !== JSON.stringify(st.liveSite.photos[key]);
  const isNewFile = key => !!(draft.photos[key] && draft.files[draft.photos[key].src]);
  const newKey = () => "own_" + Date.now().toString(36) + (ownN.current++);
  const pruneOwn = key => { if (/^own_/.test(key) && !(draft.photos[key] || {}).library && !uses(key).length) delete draft.photos[key]; cleanupFiles(); };
  const ownPhoto = (path, caption = "") => { const k = newKey(); draft.photos[k] = { src: path, title: "", caption }; return k; };
  const processUploads = async (files, onPath, added = false) => {
    const list = [...files]; let ok = 0; const bad = [];
    for (let n = 0; n < list.length; n++) {
      const f = list[n];
      setProgress(`Processing photo ${n + 1} of ${list.length}...`);
      if (f.size > 30 * 1024 * 1024) { bad.push(`${f.name} (larger than 30 MB)`); continue; }
      try {
        const blob = await resize(f);
        const base = (slug(f.name.replace(/\.[^.]+$/, "")) || "photo").slice(0, 24);
        const path = `images/site/${base}-${Date.now().toString(36)}${n}.jpg`;
        draft.files[path] = blob; onPath(path, f); ok++;
      } catch { bad.push(`${f.name} (this format can't be read here; use JPG or PNG)`); }
    }
    setProgress("");
    if (bad.length) toast("Not added: " + bad.join(", "), true);
    else if (ok) toast(ok > 1 ? `${ok} photos added` : added ? "Photo added" : "Photo updated");
    cleanupFiles(); save();
  };
  /* hero and activities hold { img, place|title } objects; gallery holds photo keys */
  const objSec = () => section === "hero" || section === "activities";
  const slotArr = () => draft[section];
  const slotKey = i => objSec() ? slotArr()[i].img : slotArr()[i];
  const setSlot = (i, k) => { if (objSec()) slotArr()[i].img = k; else slotArr()[i] = k; };
  const pushSlot = k => slotArr().push(section === "hero" ? { img: k, place: "" } : section === "activities" ? { img: k, title: "" } : k);
  const addSite = files => processUploads(files, path => pushSlot(ownPhoto(path)));
  const replaceSlot = (i, file) => processUploads([file], path => {
    const old = slotKey(i), cap = section === "gallery" ? (draft.photos[old] || {}).caption || "" : "";
    setSlot(i, ownPhoto(path, cap)); pruneOwn(old);
  });
  const replaceKey = (key, file) => processUploads([file], path => { draft.photos[key] = { src: path, title: "", caption: (draft.photos[key] || {}).caption || "" }; });
  const slotAct = (i, act) => {
    const arr = slotArr();
    if (act === "left" && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
    if (act === "right" && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
    if (act === "del") {
      if (section === "hero" && arr.length < 2) { toast("The slideshow needs at least one photo. Add another photo first, then remove this one.", true); return; }
      if (!confirm("Remove this photo from the " + ({ hero: "slideshow", activities: "activities collage" }[section] || "gallery") + "?")) return;
      const [gone] = arr.splice(i, 1); pruneOwn(objSec() ? gone.img : gone);
    }
    save();
  };
  const undoKey = key => { draft.photos[key] = clone(st.liveSite.photos[key]); cleanupFiles(); save(); };

  /* ---------- Reviews ---------- */
  const curR = () => draft.reviews.find(r => r.id === st.selR);
  const addReview = () => {
    const r = { id: newReviewId(), name: "", country: "", rating: 5, text: "", added: new Date().toISOString().slice(0, 10) };
    draft.reviews.unshift(r); st.selR = r.id; save();
    setTimeout(() => { const f = document.getElementById("r-name"); if (f) f.focus(); scrollToEditor(); }, 30);
  };
  const moveReview = (i, d) => {
    const j = i + d; if (j < 0 || j >= draft.reviews.length) return;
    [draft.reviews[i], draft.reviews[j]] = [draft.reviews[j], draft.reviews[i]]; save();
  };
  const setR = (r, k, val) => { r[k] = val; save(); };
  const removeReview = r => {
    if (!confirm(`Remove the review by "${r.name || "this customer"}"? It will disappear from the website when you publish.`)) return;
    const i = draft.reviews.indexOf(r);
    draft.reviews.splice(i, 1); cleanupFiles();
    st.selR = (draft.reviews[i] || draft.reviews[i - 1] || {}).id || null;
    save(); toast("Review removed (not published yet)");
  };
  const setReviewPhoto = async (r, file) => {
    if (file.size > 30 * 1024 * 1024) { toast("That photo is larger than 30 MB.", true); return; }
    try {
      setProgress("Processing photo...");
      const blob = await resizeSquare(file);
      const path = `images/reviews/${r.id}-${Date.now().toString(36)}.jpg`;
      draft.files[path] = blob; r.photo = path; cleanupFiles(); save(); toast("Photo added");
    } catch { toast("This photo format can't be read here; use JPG or PNG.", true); }
    setProgress("");
  };
  const removeReviewPhoto = r => { delete r.photo; cleanupFiles(); save(); };

  /* ---------- Tour package photos (first photo = card photo, the rest = details gallery) ---------- */
  const pkList = id => { const m = draft.pkPhotos[id]; return m ? [m.img, ...m.gallery].filter(Boolean) : []; };
  const pkSet = (id, arr) => { draft.pkPhotos[id] = { img: arr[0] || "", gallery: arr.slice(1) }; };
  const pkAct = (p, i, act) => {
    const arr = pkList(p.id);
    if (act === "left" && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
    if (act === "right" && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
    if (act === "main") arr.unshift(arr.splice(i, 1)[0]);
    if (act === "del") {
      if (arr.length < 2) { toast("Each package needs a main photo. Add another photo first, then remove this one.", true); return; }
      if (!confirm(`Remove this photo from "${p.title}"?`)) return;
      const [gone] = arr.splice(i, 1); pkSet(p.id, arr); pruneOwn(gone);
    }
    pkSet(p.id, arr); save();
  };
  const pkAdd = (p, files) => processUploads(files, path => { pkSet(p.id, [...pkList(p.id), ownPhoto(path)]); }, true);
  const pkReplace = (p, i, file) => processUploads([file], path => { const arr = pkList(p.id), old = arr[i]; arr[i] = ownPhoto(path); pkSet(p.id, arr); pruneOwn(old); });
  const pkPick = p => pickFor(`Add photos to "${p.title}"`, true, keys => { pkSet(p.id, [...pkList(p.id), ...keys]); save(); });
  const pkPickSlot = (p, i) => pickFor(`Change photo ${i + 1} of "${p.title}"`, false, ([k]) => { const arr = pkList(p.id), old = arr[i]; arr[i] = k; pkSet(p.id, arr); pruneOwn(old); save(); });

  /* ---------- Photo Library ---------- */
  const isLocal = key => !/^(https?:|blob:)/.test((draft.photos[key] || {}).src || "");
  const fileUses = key => [...PAGE_SLOTS.filter(([k]) => k === key).map(x => x[1]), ...DEST.filter(d => d.img === key).map(d => "Destination: " + d.name)];
  const uniqueKey = (base, self) => { let k = base || "photo", n = 2; while (draft.photos[k] && k !== self) k = `${base}-${n++}`; return k; };
  const uploadToLibrary = async files => {
    const keys = [];
    await processUploads(files, (path, f) => {
      const k = uniqueKey(keySlug(f.name) || "photo");
      draft.photos[k] = { src: path, title: f.name.replace(/\.[^.]+$/, ""), caption: "", library: true };
      keys.push(k);
    }, true);
    return keys;
  };
  const renameKey = (from, raw) => {
    const to = uniqueKey(keySlug(raw), from);
    if (!raw.trim() || to === from) { rerender(); return; }
    if (fileUses(from).length) { toast("This photo name is used in the page files, so it can't be renamed here.", true); rerender(); return; }
    const entries = Object.entries(draft.photos).map(([k, v]) => [k === from ? to : k, v]);
    draft.photos = Object.fromEntries(entries);
    draft.vehicles.forEach(v => (v.photos || []).forEach(p => { if (p.src === from) p.src = to; }));
    draft.hero.forEach(h => { if (h.img === from) h.img = to; });
    draft.gallery = draft.gallery.map(k => k === from ? to : k);
    draft.activities.forEach(a => { if (a.img === from) a.img = to; });
    Object.values(draft.pkPhotos).forEach(m => { if (m.img === from) m.img = to; m.gallery = m.gallery.map(k => k === from ? to : k); });
    save(); toast(`Renamed to "${to}"`);
  };
  const deleteLib = key => {
    if (uses(key).length) { toast("This photo is still in use. Remove it from those places first.", true); return; }
    if (!confirm(`Delete the photo "${key}" from the library?`)) return;
    delete draft.photos[key]; cleanupFiles(); save(); toast("Photo deleted (not published yet)");
  };
  const copyKey = key => { (navigator.clipboard ? navigator.clipboard.writeText(key) : Promise.reject()).then(() => toast(`Copied photo name: ${key}`), () => toast(`Photo name: ${key}`)); };
  const pickFor = (title, multi, onPick) => setPicker({ title, multi, onPick });
  const pickVehiclePhotos = () => { const v = cur(); if (!v) return; pickFor(`Add photos to ${v.name || "this vehicle"}`, true, keys => {
    v.photos = v.photos || [];
    keys.forEach(k => { const view = guessView(k + " " + (draft.photos[k].caption || "")); v.photos.push({ src: k, type: view === "interior" ? "interior" : "exterior", view, caption: draft.photos[k].caption || "" }); });
    save();
  }); };
  const pickSite = () => pickFor({ hero: "Add slides to the home slideshow", activities: "Add photos to the activities collage" }[section] || "Add photos to the home gallery", true, keys => {
    keys.forEach(pushSlot);
    save();
  });
  const pickSlot = i => pickFor(section === "hero" ? `Change slide ${i + 1}` : `Change photo ${i + 1}`, false, ([k]) => {
    const old = slotKey(i); setSlot(i, k); pruneOwn(old);
    save();
  });
  const pickKey = (key, label) => pickFor(`Change the photo for: ${label}`, false, ([k]) => {
    if (k === key) return;
    draft.photos[key] = { ...draft.photos[k], caption: (draft.photos[key] || {}).caption || draft.photos[k].caption || "" };
    delete draft.photos[key].library; cleanupFiles(); save();
  });

  /* ---------- Discard / preview ---------- */
  const discard = async () => {
    if (!confirm("Discard all unpublished changes (vehicles, website photos, tour package photos and reviews) and go back to the published website?")) return;
    st.draft = freshDraft();
    Object.values(urlCache.current).forEach(u => URL.revokeObjectURL(u)); urlCache.current = {};
    if (!st.draft.vehicles.some(v => v.id === st.sel)) st.sel = (st.draft.vehicles[0] || {}).id || null;
    await save(true); toast("Changes discarded");
  };
  const preview = async () => {
    const w = window.open("about:blank", "_blank");
    await save(true);
    const page = asset(mode === "vehicles" ? "vehicles" : mode === "reviews" ? "reviews" : "");
    const url = isDirty() ? page + "?preview=1" : page;
    if (w) w.location.href = url; else location.href = url;
  };

  /* ---------- Publish ---------- */
  const validate = () => {
    const problems = [];
    draft.vehicles.forEach((v, i) => { if (!String(v.name || "").trim()) problems.push(`Vehicle ${i + 1} has no name.`); });
    const ids = draft.vehicles.map(v => v.id);
    if (new Set(ids).size !== ids.length) problems.push("Two vehicles have the same page address.");
    draft.reviews.forEach((r, i) => { if (!String(r.name || "").trim() || !String(r.text || "").trim()) problems.push(`Review ${i + 1} needs a name and review text.`); });
    if (problems.length) {
      toast(problems.join(" "), true);
      const bad = draft.vehicles.find(v => !String(v.name || "").trim()), badR = draft.reviews.find(r => !String(r.name || "").trim() || !String(r.text || "").trim());
      if (bad) { st.sel = bad.id; setMode("vehicles"); } else if (badR) { st.selR = badR.id; setMode("reviews"); }
      rerender(); return false;
    }
    return true;
  };
  /* tours.json also holds text edited by hand, so the photos are merged into the CURRENT file
     (read just before publishing), and only for the packages whose photos changed here. */
  const changedPk = () => Object.fromEntries(Object.entries(draft.pkPhotos).filter(([id, m]) => JSON.stringify(m) !== JSON.stringify(st.livePk[id])));
  const currentTours = async dir => {
    try {
      if (dir) return JSON.parse(await (await (await (await dir.getDirectoryHandle("data")).getFileHandle("tours.json")).getFile()).text());
      const r = await fetch(asset("data/tours.json"), { cache: "no-cache" });
      if (r.ok) return await r.json();
    } catch { /* fall back to the copy loaded with this page */ }
    return { _help: st.toursHelp, packages: st.PKGS };
  };
  const outFiles = tours => {
    const out = [];
    if (vehiclesDirty()) out.push(["data/vehicles.json", JSON.stringify({ _note: `Vehicle list. Edit with the admin page (/admin). Blank specifications show as "Ask us". Last published: ${stamp()}`, vehicles: draft.vehicles.map(normalize) }, null, 2) + "\n"]);
    if (reviewsDirty()) out.push(["data/reviews.json", JSON.stringify({ _help: st.reviewsHelp, reviews: draft.reviews.map(normReview) }, null, 2) + "\n"]);
    if (pkDirty() && tours) out.push(["data/tours.json", JSON.stringify({ ...tours, packages: withPkPhotos(tours.packages || [], changedPk()) }, null, 2) + "\n"]);
    if (siteDirty()) out.push(["data/photos.json", JSON.stringify({ _note: `Website photos, home gallery and home slideshow. Edit with the admin page (/admin, Website Photos). Last published: ${stamp()}`, photos: draft.photos, gallery: draft.gallery, hero: draft.hero, activities: draft.activities }, null, 2) + "\n"]);
    return out;
  };
  const newFiles = () => { const used = usedPaths(); return Object.entries(draft.files).filter(([k]) => used.has(k)); };
  const uploadList = (data, imgs) => {
    const folders = [...new Set(imgs.map(([p]) => p.split("/").slice(0, -1).join("/")))];
    return andList(data.map(([n]) => n).concat(folders.map(f => `the ${f} folder`)));
  };
  const summary = imgs => andList([vehiclesDirty() ? "the vehicle list" : "", siteDirty() ? "the website photos" : "", pkDirty() ? "the tour package photos" : "", reviewsDirty() ? "the reviews" : "", imgs.length ? `${imgs.length} new photo file${imgs.length > 1 ? "s" : ""}` : ""].filter(Boolean));
  const openPublish = () => { if (!isDirty()) { toast("There are no changes to publish."); return; } if (validate()) setDlg("publish"); };

  const publishZip = async () => {
    try {
      const enc = new TextEncoder(), data = outFiles(pkDirty() ? await currentTours() : null), imgs = newFiles();
      const what = summary(imgs), list = uploadList(data, imgs);
      const arr = await Promise.all(imgs.map(([path, blob]) => blob.arrayBuffer().then(b => ({ name: path, data: new Uint8Array(b) }))));
      const zip = new Blob([makeZip(data.map(([name, text]) => ({ name, data: enc.encode(text) })).concat(arr))], { type: "application/zip" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(zip);
      a.download = `jj-journeys-website-update-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      setDlg({ done: <>
        <p>The update file has been downloaded. It contains {what}.</p>
        <ol><li>Unzip it into the website's <code>public</code> folder (to keep the source up to date) and into the uploaded site on your web host (the built <code>dist</code> folder). Choose <b>Replace</b> when asked.</li>
          <li>On the web host, upload {list}. No rebuild is needed.</li>
          <li>Open your website to check. This draft clears itself once the new files are live.</li></ol></> });
    } catch (e) { toast("Could not create the ZIP: " + e.message, true); }
  };
  const writePath = async (dir, path, data) => {
    const parts = path.split("/"); let d = dir;
    for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p, { create: true });
    const fh = await d.getFileHandle(parts[parts.length - 1], { create: true });
    const w = await fh.createWritable(); await w.write(data); await w.close();
  };
  const publishFolder = async () => {
    let dir;
    try { dir = await window.showDirectoryPicker({ id: "jj-site", mode: "readwrite" }); } catch { return; }
    try {
      try { await (await dir.getDirectoryHandle("data")).getFileHandle("vehicles.json"); }
      catch { toast('That folder doesn\'t look right. Choose the project\'s "public" folder or the built "dist" folder (it contains a "data" folder).', true); return; }
      const tours = pkDirty() ? await currentTours(dir) : null;
      const data = outFiles(tours), imgs = newFiles(), what = summary(imgs), list = uploadList(data, imgs);
      for (const [path, blob] of imgs) await writePath(dir, path, blob);
      for (const [path, text] of data) await writePath(dir, path, text);
      st.live = draft.vehicles.map(normalize);
      st.liveSite = { photos: clone(draft.photos), gallery: clone(draft.gallery), hero: clone(draft.hero), activities: clone(draft.activities) };
      st.PKGS = tours ? withPkPhotos(tours.packages || [], changedPk()) : st.PKGS; st.livePk = clone(draft.pkPhotos); st.liveReviews = draft.reviews.map(normReview);
      st.draft = freshDraft();
      await save(true);
      setDlg({ done: <><p>Saved into the folder "{dir.name}": {what}.</p>
        <ol><li>If you saved into <code>public</code>, also upload {list} to your web host (or run <code>npm run build</code> and upload <code>dist</code>).</li>
          <li>Open your website to check the changes.</li></ol></> });
    } catch (e) { toast("Could not save into the folder: " + e.message + ". Try the ZIP option instead.", true); }
  };

  /* ---------- Render ---------- */
  const v = cur();
  const sel_ = (k, opts) => (
    <select id={`f-${k}`} value={String(v[k] || "")} onChange={e => setField(v, k, e.target.value)}>
      {opts.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
      {v[k] && !opts.some(o => o[0] === v[k]) && <option value={v[k]}>{v[k]}</option>}
    </select>
  );

  const vehicleEditor = !v ? <div className="adm-card adm-empty"><h2>No vehicle selected</h2><p>Add a vehicle to get started.</p></div> : (() => {
    const inLive = st.live.some(x => x.id === v.id);
    const url = `/vehicles/${v.id}`;
    const ph = v.photos || [];
    return (<>
      <section className="adm-card">
        <h2>Vehicle details</h2>
        <p className="hint">Page address: <a href={asset(url.slice(1)) + (inLive ? "" : "?preview=1")} target="_blank" rel="noopener" style={{ color: "var(--ocean)" }}>{url}</a>{inLive ? "" : " (new, not published yet)"}</p>
        <div className="adm-grid">
          <div className="field"><label htmlFor="f-name">Vehicle name *</label><input id="f-name" value={v.name} required placeholder="e.g. Toyota KDH Van" onChange={e => setField(v, "name", e.target.value)} /></div>
          <div className="field"><label htmlFor="f-model">Model / year</label><input id="f-model" value={v.model} placeholder="e.g. KDH 201, 2014" onChange={e => setField(v, "model", e.target.value)} /></div>
          <div className="field"><label htmlFor="f-category">Category</label><input id="f-category" value={v.category} list="cats" placeholder="e.g. Van" onChange={e => setField(v, "category", e.target.value)} /></div>
          <div className="field full"><label className="switch"><input type="checkbox" checked={v.available !== false} onChange={e => setField(v, "available", e.target.checked)} /> <span>Available for booking</span></label><span className="help">Unavailable vehicles stay on the website with a "Currently unavailable" label and move to the end of the list.</span></div>
          <div className="field full"><label htmlFor="f-description">Short description</label><textarea id="f-description" rows={3} value={v.description} onChange={e => setField(v, "description", e.target.value)} /></div>
        </div>
        <datalist id="cats">{CATS.map(c => <option key={c}>{c}</option>)}</datalist>
      </section>

      <section className="adm-card">
        <h2>Specifications</h2>
        <p className="hint">Enter your vehicle's actual details. Anything left blank shows on the website as "Ask us".</p>
        <div className="adm-grid">
          <div className="field"><label htmlFor="f-passengers">Passenger capacity</label><input id="f-passengers" value={v.passengers} placeholder="e.g. 3 passengers" onChange={e => setField(v, "passengers", e.target.value)} /></div>
          <div className="field span2"><label htmlFor="f-luggage">Luggage capacity</label><input id="f-luggage" value={v.luggage} placeholder="e.g. 2 large suitcases + 2 small bags" onChange={e => setField(v, "luggage", e.target.value)} /></div>
          <div className="field"><label htmlFor="f-ac">Air conditioning</label>{sel_("ac", [["", "Not specified"], ["Yes", "Yes"], ["No", "No"]])}</div>
          <div className="field"><label htmlFor="f-transmission">Transmission</label>{sel_("transmission", [["", "Not specified"], ["Automatic", "Automatic"], ["Manual", "Manual"]])}</div>
          <div className="field"><label htmlFor="f-fuel">Fuel type</label>{sel_("fuel", [["", "Not specified"], ["Petrol", "Petrol"], ["Diesel", "Diesel"], ["Hybrid", "Hybrid"], ["Electric", "Electric"]])}</div>
          <div className="field full"><label htmlFor="f-seating">Passenger seating information</label><textarea id="f-seating" rows={2} value={v.seating} placeholder="e.g. 1 front passenger seat and 3 rear seats with seat belts" onChange={e => setField(v, "seating", e.target.value)} /></div>
        </div>
      </section>

      <section className="adm-card">
        <h2>Travel information</h2>
        <div className="adm-grid">
          <div className="field full"><label htmlFor="f-purposes">Suitable travel purposes</label><input id="f-purposes" value={listText(v, "purposes", ",")} placeholder="Families, Airport transfers, Round tours" onChange={e => setList(v, "purposes", e.target.value, ",")} /><span className="help">Separate with commas.</span></div>
          <div className="field full"><label htmlFor="f-features">Comfort &amp; travel features</label><textarea id="f-features" rows={4} value={listText(v, "features", "\n")} placeholder={"One per line, e.g.\nReclining seats\nUSB charging"} onChange={e => setList(v, "features", e.target.value, "\n")} /><span className="help">One per line. Only list features this vehicle really has.</span></div>
          <div className="field full"><label htmlFor="f-destinations">Suitable journeys &amp; destinations</label><textarea id="f-destinations" rows={3} value={listText(v, "destinations", "\n")} placeholder="One per line" onChange={e => setList(v, "destinations", e.target.value, "\n")} /></div>
        </div>
      </section>

      <section className="adm-card">
        <h2>Photos</h2>
        <p className="hint">Add front, rear, side and interior photos. The first photo is the main image on the website. Photos are resized automatically (max 1600 px).</p>
        <DropZone title="Click to choose photos" text="JPG, PNG or WebP. You can select several at once." onFiles={addVehiclePhotos} />
        <button className="btn btn-line btn-sm lib-pick" onClick={pickVehiclePhotos}>Choose from Photo Library</button>
        <div className={`progress${progress ? " show" : ""}`} role="status" aria-live="polite">{progress}</div>
        <div className="ph-grid">{ph.length ? ph.map((p, i) => (
          <div className="ph-card" key={p.src + i}>
            <div className="im"><img src={photoURL(p.src, true)} alt={p.caption || "Photo " + (i + 1)} loading="lazy" />{i === 0 && <span className="main-tag">Main photo</span>}{draft.files[p.src] && <span className="new-tag">New</span>}</div>
            <div className="meta2">
              <select aria-label="Photo type" value={p.type === "interior" ? "interior" : "exterior"} onChange={e => { p.type = e.target.value; save(); }}><option value="exterior">Exterior</option><option value="interior">Interior</option></select>
              <select aria-label="View" value={p.view || "other"} onChange={e => { p.view = e.target.value; if (e.target.value === "interior") p.type = "interior"; save(); }}>{VIEW_OPTS.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>
              <input value={p.caption || ""} placeholder="Caption (optional)" aria-label="Caption" onChange={e => { p.caption = e.target.value; save(); }} />
            </div>
            <div className="tools">
              <button disabled={!i} aria-label="Move earlier" onClick={() => photoAct(v, i, "left")}>&#8592;</button>
              <button disabled={!i} onClick={() => photoAct(v, i, "main")}>Make main</button>
              <button disabled={i >= ph.length - 1} aria-label="Move later" onClick={() => photoAct(v, i, "right")}>&#8594;</button>
              <button className="del" aria-label="Delete photo" onClick={() => photoAct(v, i, "del")}>Delete</button>
            </div>
          </div>)) : <p style={{ color: "var(--muted)" }}>No photos yet.</p>}</div>
      </section>

      <section className="adm-card danger">
        <h2>Remove vehicle</h2>
        <p className="hint">Removes this vehicle from the website when you publish.</p>
        <button className="btn btn-danger" onClick={() => removeVehicle(v)}>Remove {v.name || "this vehicle"}</button>
      </section>
    </>);
  })();

  const siteEditor = (() => {
    const title = SECTIONS.find(s => s[0] === section)[1];
    if (section === "hero" || section === "gallery" || section === "activities") {
      const hero = section === "hero", act = section === "activities";
      const keys = hero || act ? draft[section].map(h => h.img) : draft.gallery;
      return (
        <section className="adm-card">
          <h2>{title}</h2>
          <p className="hint">{act ? "The activity photo collage shown below \"Book in Four Simple Steps\" (Home, About and Tour Packages pages). Type the activity name for each photo. The 1st, 8th, 11th, 18th... photos are shown large: the collage looks best with 5, 10, 15 or 20 photos." : hero ? "The large photos that change at the top of the home page. Wide landscape photos work best (at least 1600 px wide). Type the place name shown on each slide." : "The photo gallery on the home page. Visitors can tap a photo to see it larger. Add a short caption for each photo."}</p>
          <DropZone title="Click to add photos" text={hero ? "Landscape photos, JPG or PNG" : "JPG or PNG. You can select several at once."} onFiles={addSite} />
          <button className="btn btn-line btn-sm lib-pick" onClick={pickSite}>Choose from Photo Library</button>
          <div className={`progress${progress ? " show" : ""}`} role="status" aria-live="polite">{progress}</div>
          <div className="ph-grid">{keys.length ? keys.map((k, i) => (
            <div className="ph-card" key={k + i}>
              <div className="im"><img src={photoURL(k, true)} alt="" loading="lazy" />{hero && i === 0 && <span className="main-tag">First slide</span>}{isNewFile(k) && <span className="new-tag">New</span>}</div>
              <div className="meta2">{act
                ? <input value={draft.activities[i].title || ""} placeholder="Activity, e.g. White-Water Rafting" aria-label={`Activity name for photo ${i + 1}`} onChange={e => { draft.activities[i].title = e.target.value; save(); }} />
                : hero
                ? <input value={draft.hero[i].place || ""} placeholder="Place name, e.g. Sigiriya" aria-label={`Place name for slide ${i + 1}`} onChange={e => { draft.hero[i].place = e.target.value; save(); }} />
                : <input value={(draft.photos[k] || {}).caption || ""} placeholder="Caption, e.g. Nine Arch Bridge, Ella" aria-label={`Caption for photo ${i + 1}`}
                  onChange={e => { draft.photos[k] = { ...draft.photos[k], caption: e.target.value }; if (!e.target.value) delete draft.photos[k].caption; save(); }} />}</div>
              <div className="tools">
                <button disabled={!i} aria-label="Move earlier" onClick={() => slotAct(i, "left")}>&#8592;</button>
                <ReplaceBtn onFile={f => replaceSlot(i, f)} />
                <button onClick={() => pickSlot(i)}>Choose</button>
                <button disabled={i >= keys.length - 1} aria-label="Move later" onClick={() => slotAct(i, "right")}>&#8594;</button>
                <button className="del" onClick={() => slotAct(i, "del")}>Remove</button>
              </div>
            </div>)) : <p style={{ color: "var(--muted)" }}>No photos yet.</p>}</div>
        </section>
      );
    }
    if (section === "packages") return (
      <section className="adm-card">
        <h2>{title}</h2>
        <p className="hint">Photos for each tour package. The <b>first photo</b> is shown on the package card; the others appear in the photo gallery when visitors open <b>View Package Details</b>. Landscape photos work best. Photos are resized automatically (max 1600 px).</p>
        <div className={`progress${progress ? " show" : ""}`} role="status" aria-live="polite">{progress}</div>
        {PKGS.map(p => {
          const arr = pkList(p.id), changed = JSON.stringify(draft.pkPhotos[p.id]) !== JSON.stringify(st.livePk[p.id]);
          return (
            <div className="pk-adm" key={p.id}>
              <div className="pk-adm-head">
                <h3>{p.title}{changed && <span className="new-tag">Changed</span>}</h3>
                <small>{arr.length} photo{arr.length === 1 ? "" : "s"}</small>
              </div>
              <div className="ph-grid">{arr.map((k, i) => (
                <div className="ph-card" key={k + i}>
                  <div className="im"><img src={photoURL(k, true)} alt="" loading="lazy" />{i === 0 && <span className="main-tag">Card photo</span>}{isNewFile(k) && <span className="new-tag">New</span>}</div>
                  <div className="tools">
                    <button disabled={!i} aria-label="Move earlier" onClick={() => pkAct(p, i, "left")}>&#8592;</button>
                    {i > 0 && <button onClick={() => pkAct(p, i, "main")}>Make main</button>}
                    <ReplaceBtn onFile={f => pkReplace(p, i, f)} />
                    <button onClick={() => pkPickSlot(p, i)}>Choose</button>
                    <button disabled={i >= arr.length - 1} aria-label="Move later" onClick={() => pkAct(p, i, "right")}>&#8594;</button>
                    <button className="del" onClick={() => pkAct(p, i, "del")}>Remove</button>
                  </div>
                </div>))}
              </div>
              <div className="pk-adm-add">
                <DropZone title="Click to add photos" text="JPG, PNG or WebP. You can select several at once." onFiles={f => pkAdd(p, f)} />
                <button className="btn btn-line btn-sm lib-pick" onClick={() => pkPick(p)}>Choose from Photo Library</button>
              </div>
            </div>);
        })}
      </section>
    );
    let items, hint;
    if (section === "pages") {
      const m = new Map(); PAGE_SLOTS.forEach(([k, l]) => m.set(k, (m.get(k) || []).concat(l)));
      items = [...m].map(([key, labels]) => ({ key, label: labels.join("; ") }));
      hint = "The top banner and photos on each page. These spots always need a photo, so you can replace them but not remove them.";
    } else {
      items = DEST.map(d => ({ key: d.img, label: d.name }));
      hint = "One photo for each destination card on the Home and Destinations pages.";
    }
    return (
      <section className="adm-card">
        <h2>{title}</h2>
        <p className="hint">{hint} If a photo is used in more than one place, replacing it changes it everywhere it is listed.</p>
        <div className={`progress${progress ? " show" : ""}`} role="status" aria-live="polite">{progress}</div>
        <div className="ph-grid">{items.map(({ key, label }) => {
          const own = label.split("; "), others = uses(key).filter(u => !own.includes(u) && !u.endsWith(label));
          return (
            <div className="ph-card" key={key + label}>
              <div className="im"><img src={photoURL(key, true)} alt="" loading="lazy" />{isChanged(key) && <span className="new-tag">Changed</span>}</div>
              <div className="ph-info"><b>{label}</b>{others.length > 0 && <small>Also shown on: {others.join("; ")}</small>}</div>
              <div className="tools"><ReplaceBtn onFile={f => replaceKey(key, f)} /><button onClick={() => pickKey(key, label)}>Choose</button>{isChanged(key) && <button onClick={() => undoKey(key)}>Undo</button>}</div>
            </div>);
        })}</div>
      </section>
    );
  })();

  const reviewEditor = (() => {
    const r = curR();
    if (!r) return <div className="adm-card adm-empty"><h2>No review selected</h2><p>Click <b>+ Add Review</b> to add a customer review. Only add real reviews from your customers.</p></div>;
    return (<>
      <section className="adm-card">
        <h2>Customer review</h2>
        <p className="hint">Add reviews your customers sent you (WhatsApp, email, Facebook). They show on the Reviews page and the home page, in the order of the list. Only publish a customer's name and photo with their permission.</p>
        <div className="rv-photo">
          <img src={r.photo ? photoURL(r.photo, true) : asset("images/review-avatar.svg")} alt="" />
          <div>
            <b>Customer photo</b> <span className="opt">(optional)</span>
            <p className="help">A square crop is made automatically. Without a photo, a standard placeholder picture is shown.</p>
            <div className="btn-row">
              <label className="btn btn-line btn-sm">{r.photo ? "Change photo" : "Upload photo"}<input type="file" accept={ACCEPT} hidden onChange={e => { if (e.target.files.length) setReviewPhoto(r, e.target.files[0]); e.target.value = ""; }} /></label>
              {r.photo && <button className="btn btn-danger btn-sm" onClick={() => removeReviewPhoto(r)}>Remove photo</button>}
            </div>
          </div>
        </div>
        <div className={`progress${progress ? " show" : ""}`} role="status" aria-live="polite">{progress}</div>
        <div className="adm-grid" style={{ marginTop: 20 }}>
          <div className="field"><label htmlFor="r-name">Customer name *</label><input id="r-name" value={r.name || ""} placeholder="e.g. Anna M." onChange={e => setR(r, "name", e.target.value)} /></div>
          <div className="field"><label htmlFor="r-country">Country</label><select id="r-country" value={r.country || ""} onChange={e => setR(r, "country", e.target.value)}>
            <option value="">Choose a country</option>
            {r.country && !COUNTRIES.includes(r.country) && <option value={r.country}>{r.country}</option>}
            {COUNTRIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select></div>
          <div className="field"><span className="lbl" id="r-rating-l">Star rating *</span>
            <div className="rv-rate" role="radiogroup" aria-labelledby="r-rating-l">{[1, 2, 3, 4, 5].map(n => (
              <button key={n} type="button" role="radio" aria-checked={(r.rating || 5) === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} className={n <= (r.rating || 5) ? "on" : ""} onClick={() => setR(r, "rating", n)}>★</button>))}
              <span>{r.rating || 5} / 5</span></div></div>
          <div className="field full"><label htmlFor="r-text">Review *</label><textarea id="r-text" rows={5} value={r.text || ""} placeholder="The customer's own words" onChange={e => setR(r, "text", e.target.value)} /></div>
        </div>
      </section>
      <section className="adm-card danger">
        <h2>Remove review</h2>
        <p className="hint">Removes this review from the website when you publish.</p>
        <button className="btn btn-danger" onClick={() => removeReview(r)}>Remove this review</button>
      </section>
    </>);
  })();

  const libKeys = Object.keys(draft.photos);
  const LIB_FILTERS = [
    ["all", "All photos", libKeys],
    ["mine", "My uploads", libKeys.filter(isLocal)],
    ["unused", "Not used anywhere", libKeys.filter(k => !uses(k).length)],
  ];
  const libraryEditor = (() => {
    const base = (LIB_FILTERS.find(x => x[0] === libFilter) || LIB_FILTERS[0])[2];
    const q = libQuery.trim().toLowerCase();
    const keys = base.filter(k => !q || (k + " " + (draft.photos[k].caption || "") + " " + (draft.photos[k].title || "")).toLowerCase().includes(q))
      .sort((a, b) => isNewFile(b) - isNewFile(a) || isLocal(b) - isLocal(a));
    return (
      <section className="adm-card">
        <h2>Photo Library</h2>
        <p className="hint">Upload your photos here once, then use them anywhere: choose them for a vehicle, the home slideshow or gallery, or a page banner (<b>Choose from Photo Library</b> / <b>Choose</b> buttons). To use a photo in a page file (<code>data/pages/*.json</code>), copy its name into an <code>"img"</code> or <code>"image"</code> field. Photos are resized automatically (max 1600 px).</p>
        <DropZone title="Click to upload photos" text="JPG, PNG or WebP. You can select several at once." onFiles={uploadToLibrary} />
        <div className={`progress${progress ? " show" : ""}`} role="status" aria-live="polite">{progress}</div>
        <div className="lib-bar">
          <input type="search" placeholder="Search by name or caption" value={libQuery} onChange={e => setLibQuery(e.target.value)} aria-label="Search photos" />
          <span>{keys.length} photo{keys.length === 1 ? "" : "s"}</span>
        </div>
        <div className="ph-grid">{keys.map(k => {
          const p = draft.photos[k], u = uses(k), locked = fileUses(k).length > 0;
          return (
            <div className="ph-card" key={k}>
              <div className="im"><img src={photoURL(k, true)} alt="" loading="lazy" />{isNewFile(k) && <span className="new-tag">New</span>}{!isLocal(k) && <span className="main-tag" title="From Wikimedia Commons, credited on the Photo Credits page">Commons</span>}</div>
              <div className="meta2">
                <input key={k} defaultValue={k} aria-label="Photo name" title={locked ? "Used in the page files, so it can't be renamed here" : "Photo name (used in the page files)"} readOnly={locked}
                  onBlur={e => renameKey(k, e.target.value)} onKeyDown={e => { if (e.key === "Enter") e.target.blur(); }} className="keyname" />
                <input value={p.caption || ""} placeholder="Caption (optional)" aria-label={`Caption for ${k}`} onChange={e => { draft.photos[k] = { ...p, caption: e.target.value }; if (!e.target.value) delete draft.photos[k].caption; save(); }} />
              </div>
              <div className="ph-info"><small>{u.length ? <>Used on: {u.join("; ")}</> : "Not used yet"}</small></div>
              <div className="tools">
                <button onClick={() => copyKey(k)}>Copy name</button>
                <ReplaceBtn onFile={f => replaceKey(k, f)} />
                <button className="del" disabled={u.length > 0} title={u.length ? "In use, can't delete" : "Delete"} onClick={() => deleteLib(k)}>Delete</button>
              </div>
            </div>);
        })}{!keys.length && <p style={{ color: "var(--muted)" }}>No photos here yet.</p>}</div>
      </section>
    );
  })();

  return (
    <div className="admin">
      <header className="adm-top">
        <div className="container bar">
          <Link to="/" className="logo"><img src={asset("images/logo-icon-light.png")} alt="JJ Journeys" style={{ height: 38, width: "auto" }} /><span className="logo-text">Website Admin<small>JJ Journeys</small></span></Link>
          <span className={`adm-status${dirty && !saving ? " dirty" : ""}`} role="status" aria-live="polite">
            {saving ? "Saving draft..." : dirty ? "Unpublished changes (saved as draft in this browser)" : "Everything is published"}</span>
          <div className="adm-actions">
            <button className="btn btn-ghost-dark" onClick={preview}>Preview Website</button>
            <button className="btn btn-ghost-dark" disabled={!dirty} onClick={discard}>Discard Changes</button>
            <button className="btn btn-gold" onClick={openPublish}>Publish Changes</button>
          </div>
        </div>
      </header>

      <div className="container adm-wrap">
        <aside className="adm-side" aria-label="What to edit">
          <div className="adm-mode" role="tablist" aria-label="What to edit">
            <button role="tab" className={mode === "vehicles" ? "on" : ""} aria-selected={mode === "vehicles"} onClick={() => setMode("vehicles")}>Vehicles</button>
            <button role="tab" className={mode === "photos" ? "on" : ""} aria-selected={mode === "photos"} onClick={() => setMode("photos")}>Website Photos</button>
            <button role="tab" className={mode === "library" ? "on" : ""} aria-selected={mode === "library"} onClick={() => setMode("library")}>Photo Library</button>
            <button role="tab" className={mode === "reviews" ? "on" : ""} aria-selected={mode === "reviews"} onClick={() => setMode("reviews")}>Reviews</button>
          </div>
          {mode === "vehicles" ? (<div>
            <h2>Vehicles</h2>
            <div className="adm-list">{draft.vehicles.length ? draft.vehicles.map((x, i) => {
              const p = (x.photos || [])[0];
              const pick = () => { st.sel = x.id; rerender(); scrollToEditor(); };
              return (
                <div key={x.id + i} className={`adm-item${x.id === st.sel ? " on" : ""}${x.available === false ? " off" : ""}`} role="button" tabIndex={0} aria-pressed={x.id === st.sel}
                  onClick={pick} onKeyDown={e => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); pick(); } }}>
                  {p ? <img className="th" src={photoURL(p.src, true)} alt="" /> : <span className="th" />}
                  <span><b>{x.name || "Untitled vehicle"}</b><small>{x.available === false ? "Unavailable" : "Available"}</small></span>
                  <span className="mv">
                    <button disabled={!i} aria-label="Move up" onClick={e => { e.stopPropagation(); moveVehicle(i, -1); }}>&#9650;</button>
                    <button disabled={i >= draft.vehicles.length - 1} aria-label="Move down" onClick={e => { e.stopPropagation(); moveVehicle(i, 1); }}>&#9660;</button>
                  </span>
                </div>);
            }) : <p style={{ color: "var(--muted)", padding: 6 }}>No vehicles yet.</p>}</div>
            <button className="btn btn-primary btn-block" onClick={addVehicle}>+ Add Vehicle</button>
          </div>) : mode === "reviews" ? (<div>
            <h2>Reviews</h2>
            <div className="adm-list">{draft.reviews.length ? draft.reviews.map((x, i) => {
              const pick = () => { st.selR = x.id; rerender(); scrollToEditor(); };
              return (
                <div key={x.id} className={`adm-item${x.id === st.selR ? " on" : ""}`} role="button" tabIndex={0} aria-pressed={x.id === st.selR}
                  onClick={pick} onKeyDown={e => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); pick(); } }}>
                  <img className="th rv" src={x.photo ? photoURL(x.photo, true) : asset("images/review-avatar.svg")} alt="" />
                  <span><b>{x.name || "New review"}</b><small className="nodot rv-stars">{"★".repeat(x.rating || 5)}{x.country ? " · " + x.country : ""}</small></span>
                  <span className="mv">
                    <button disabled={!i} aria-label="Move up" onClick={e => { e.stopPropagation(); moveReview(i, -1); }}>&#9650;</button>
                    <button disabled={i >= draft.reviews.length - 1} aria-label="Move down" onClick={e => { e.stopPropagation(); moveReview(i, 1); }}>&#9660;</button>
                  </span>
                </div>);
            }) : <p style={{ color: "var(--muted)", padding: 6 }}>No reviews yet.</p>}</div>
            <button className="btn btn-primary btn-block" onClick={addReview}>+ Add Review</button>
          </div>) : mode === "library" ? (<div>
            <h2>Photo Library</h2>
            <div className="adm-list">{LIB_FILTERS.map(([id, name, list]) => (
              <div key={id} className={`adm-item psec${id === libFilter ? " on" : ""}`} role="button" tabIndex={0} aria-pressed={id === libFilter}
                onClick={() => { setLibFilter(id); scrollToEditor(); }}
                onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setLibFilter(id); } }}>
                <span><b>{name}</b><small className="nodot">{list.length} photos</small></span>
              </div>))}</div>
          </div>) : (<div>
            <h2>Website Photos</h2>
            <div className="adm-list">{SECTIONS.map(([id, name, count]) => (
              <div key={id} className={`adm-item psec${id === section ? " on" : ""}`} role="button" tabIndex={0} aria-pressed={id === section}
                onClick={() => { setSection(id); setProgress(""); scrollToEditor(); }}
                onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSection(id); } }}>
                <span><b>{name}</b><small className="nodot">{count}</small></span>
              </div>))}</div>
          </div>)}
        </aside>
        <main className="adm-main" ref={editorRef}>{mode === "vehicles" ? vehicleEditor : mode === "library" ? libraryEditor : mode === "reviews" ? reviewEditor : siteEditor}</main>
      </div>

      <div className={`adm-dialog${dlg === "publish" ? " open" : ""}`} role="dialog" aria-modal="true" aria-label="Publish your changes" onClick={e => { if (e.target === e.currentTarget) setDlg(null); }}>
        <div className="box">
          <h3>Publish your changes</h3>
          <p>Your changes are saved in this browser as a draft. To put them on the website, choose one option:</p>
          {"showDirectoryPicker" in window && (
            <button className="pub-option" onClick={publishFolder}>
              <span className="ic">&#128193;</span>
              <span><b>Save into the website folder</b><small>Choose the project's <code>public</code> folder, or the built <code>dist</code> folder. The changed data files and new photos are written into it directly.</small></span>
            </button>)}
          <button className="pub-option" onClick={publishZip}>
            <span className="ic">&#11015;</span>
            <span><b>Download an update file (ZIP)</b><small>Contains the changed files in <code>data/</code> and new photos in <code>images/</code>. Unzip it into the website folder and replace the files (the next screen explains).</small></span>
          </button>
          <div className="btn-row"><button className="btn btn-line" onClick={() => setDlg(null)}>Cancel</button></div>
        </div>
      </div>

      <div className={`adm-dialog${dlg && dlg.done ? " open" : ""}`} role="dialog" aria-modal="true" aria-label="Done" onClick={e => { if (e.target === e.currentTarget) setDlg(null); }}>
        <div className="box">
          <h3>Done</h3>
          <div>{dlg && dlg.done}</div>
          <div className="btn-row"><button className="btn btn-primary" onClick={() => setDlg(null)}>OK</button></div>
        </div>
      </div>

      <PhotoPicker key={picker ? picker.title : "none"} picker={picker} photos={draft.photos} photoURL={photoURL} onClose={() => setPicker(null)} onUpload={uploadToLibrary} />

      <div className={`adm-toast${toastS ? " show" : ""}${toastS && toastS.err ? " err" : ""}`} role="status" aria-live="polite">{toastS && toastS.msg}</div>
    </div>
  );
}
