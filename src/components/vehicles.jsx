import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useData } from "../lib/data.jsx";
import { Icon, WaIcon } from "../lib/icons.jsx";
import { useUi } from "./Modals.jsx";
import { Img, PriceLink } from "./ui.jsx";

export const VIEW_NAMES = { front: "Front", rear: "Rear", side: "Side", interior: "Interior", other: "Photo" };
export const SPECS = [
  ["passengers", "users", "Passengers"],
  ["luggage", "bag", "Luggage"],
  ["ac", "snow", "Air conditioning"],
  ["transmission", "gear", "Transmission"],
  ["fuel", "fuel", "Fuel type"],
];
const specVal = (v, k) => String(v[k] ?? "").trim();
/* Specifications are never invented: blanks show "Ask us" */
export const Spec = ({ v, k }) => specVal(v, k) ? <>{specVal(v, k)}</> : <span className="ask">Ask us</span>;
export const vPhotos = v => (v.photos || []).filter(p => p && p.src);
const photoCap = (v, p) => `${v.name}${p.caption ? " - " + p.caption : ""}`;
export const sortVehicles = list => [...list].sort((a, b) => (b.available !== false) - (a.available !== false));

const AvailBadge = ({ v }) => v.available === false
  ? <span className="v-avail off">Currently unavailable</span>
  : <span className="v-avail on">Available</span>;

/* Swipeable photo slider: arrows, dots, keyboard, tap to enlarge */
export function VSlider({ v, list, sizes, big = false, index, onIndex }) {
  const { openLightbox } = useUi();
  const [own, setOwn] = useState(0);
  const i = index ?? own;
  const n = list.length;
  const go = k => { const j = (k + n) % n; setOwn(j); onIndex && onIndex(j); };
  const touch = useRef({ x: null, y: 0, moved: false });
  if (!n) return <div className="vslider empty"><div className="ph err" /></div>;
  const items = list.map(p => ({ key: p.src, caption: photoCap(v, p), noCredit: true }));
  const enlarge = j => openLightbox(items, j);
  return (
    <div className={`vslider${big ? " big" : ""}`} tabIndex={0} aria-roledescription="carousel" aria-label={`Photos of ${v.name}`}
      onKeyDown={e => { if (e.key === "ArrowLeft") go(i - 1); if (e.key === "ArrowRight") go(i + 1); if (e.key === "Enter" && e.target === e.currentTarget) enlarge(i); }}
      onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, moved: false }; }}
      onTouchMove={e => { if (touch.current.x !== null && Math.abs(e.touches[0].clientX - touch.current.x) > 10) touch.current.moved = true; }}
      onTouchEnd={e => {
        const t = touch.current; if (t.x === null) return;
        const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(i + (dx < 0 ? 1 : -1));
        t.x = null;
      }}
      onClickCapture={e => { if (touch.current.moved) { e.stopPropagation(); e.preventDefault(); touch.current.moved = false; } }}>
      <div className="vtrack" style={{ transform: `translateX(-${i * 100}%)` }}>
        {list.map((p, j) => (
          <Img key={p.src + j} k={p.src} alt={photoCap(v, p)} className="vslide" sizes={sizes} role="button" tabIndex={-1}
            aria-label={`Photo ${j + 1} of ${n}: ${p.caption || v.name}. Open larger`} onClick={() => enlarge(j)} />
        ))}
      </div>
      {n > 1 && <>
        <button className="vs-btn vs-prev" aria-label="Previous photo" onClick={e => { e.stopPropagation(); go(i - 1); }}><Icon n="left" /></button>
        <button className="vs-btn vs-next" aria-label="Next photo" onClick={e => { e.stopPropagation(); go(i + 1); }}><Icon n="arrow" /></button>
        <div className="vs-dots" aria-hidden="true">{list.map((_, j) => <span key={j} className={j === i ? "on" : ""} />)}</div>
      </>}
      <span className="vs-view"><Icon n="camera" /><span>{VIEW_NAMES[list[i].view] || list[i].caption || "Photo"}</span>{n > 1 && <> &middot; <b>{i + 1}</b>/{n}</>}</span>
    </div>
  );
}

export function VehicleCard({ v, home = false }) {
  const { waLink, vehicleMsg } = useData();
  const off = v.available === false;
  const url = `/vehicles/${encodeURIComponent(v.id)}`;
  return (
    <article className={`vcard reveal${off ? " unavailable" : ""}${home ? " compact" : ""}`} id={v.id}>
      <div className="vmedia">
        <VSlider v={v} list={vPhotos(v)} sizes={home ? "(max-width:640px) 100vw, (max-width:1024px) 50vw, 20vw" : "(max-width:640px) 100vw, (max-width:1024px) 50vw, 33vw"} />
        <span className="v-cat">{v.category || "Vehicle"}</span>
        <AvailBadge v={v} />
      </div>
      <div className="body">
        <div className="vhead"><h3><Link to={url}>{v.name}</Link></h3>{v.model && <span className="vmodel">{v.model}</span>}</div>
        <p className="vdesc">{v.description}</p>
        {!home && <>
          <ul className="vspecs">{SPECS.map(([k, ic, label]) => <li key={k}><Icon n={ic} /><span><small>{label}</small><Spec v={v} k={k} /></span></li>)}</ul>
          <div className="tags">{(v.purposes || []).map(s => <span key={s}>{s}</span>)}</div>
        </>}
        <PriceLink name={v.name} />
        <div className="vactions">
          <Link className="btn btn-line" to={url}>View Details</Link>
          <a className="btn btn-wa" href={waLink(vehicleMsg(v))} target="_blank" rel="noopener" aria-label={`${off ? "Ask about availability of" : "Book"} the ${v.name} on WhatsApp`}><WaIcon />{off ? "Ask" : "Book"}</a>
        </div>
      </div>
    </article>
  );
}

export function Vehicles({ home = false, limit, exclude }) {
  const { vehicles, waLink } = useData();
  const list = sortVehicles(vehicles).filter(v => v.id !== exclude).slice(0, limit || undefined);
  if (!list.length) return <p className="center">Our vehicle list is being updated. Please <a href={waLink("Hello JJ Journeys, which vehicles are available?")} target="_blank" rel="noopener" style={{ color: "var(--green)", fontWeight: 600 }}>ask us on WhatsApp</a>.</p>;
  return <div className={`vcard-grid${home ? " home" : ""}`}>{list.map(v => <VehicleCard key={v.id} v={v} home={home} />)}</div>;
}

/* ---------- Vehicle details ---------- */
const Note = ({ icon = "info", children }) => <p className="vd-note"><Icon n={icon} /><span>{children}</span></p>;
const ListBlock = ({ arr, empty }) => arr && arr.length
  ? <ul className="vd-list">{arr.map(x => <li key={x}><Icon n="check" /><span>{x}</span></li>)}</ul>
  : <Note>{empty}</Note>;

export function VehicleDetail({ v }) {
  const { waLink, vehicleMsg, tel, phoneText } = useData();
  const { book, openLightbox } = useUi();
  const [tab, setTab] = useState("all");
  const [idx, setIdx] = useState(0);
  const thumbs = useRef(null);
  const off = v.available === false;
  const all = vPhotos(v), ext = all.filter(p => p.type !== "interior"), int = all.filter(p => p.type === "interior");
  const list = tab === "exterior" ? ext : tab === "interior" ? int : all;
  useEffect(() => { setIdx(0); }, [tab, v.id]);
  useEffect(() => {
    const on = thumbs.current && thumbs.current.children[idx];
    if (on) thumbs.current.scrollTo({ left: on.offsetLeft - thumbs.current.clientWidth / 2 + on.clientWidth / 2, behavior: "smooth" });
  }, [idx]);
  const grid = (arr, label) => arr.length
    ? <div className="vd-photos">{arr.map((p, j) => (
      <button key={p.src + j} className="vd-photo" aria-label={`Open photo: ${p.caption || v.name}`} onClick={() => openLightbox(arr.map(q => ({ key: q.src, caption: photoCap(v, q), noCredit: true })), j)}>
        <Img k={p.src} alt={photoCap(v, p)} sizes="(max-width:640px) 50vw, 25vw" /><span>{p.caption || VIEW_NAMES[p.view] || ""}</span>
      </button>))}</div>
    : <Note icon="camera">{label === "interior" ? "Interior" : "Exterior"} photos coming soon. Ask us on WhatsApp and we'll send you some.</Note>;
  const seating = v.seating || (specVal(v, "passengers") ? `Seats up to ${specVal(v, "passengers")} passengers.` : "");
  const Tab = ({ id, label, n }) => <button className={`chip${tab === id ? " active" : ""}`} aria-pressed={tab === id} onClick={() => setTab(id)}>{label} ({n})</button>;

  return (<>
    <div className="vd-top">
      <div className="vd-gallery">
        <div className="vd-tabs" role="group" aria-label="Filter photos">
          <Tab id="all" label="All photos" n={all.length} />
          {ext.length > 0 && <Tab id="exterior" label="Exterior" n={ext.length} />}
          {int.length > 0 && <Tab id="interior" label="Interior" n={int.length} />}
        </div>
        <div className="vd-stage"><VSlider key={tab} v={v} list={list} big sizes="(max-width:1024px) 100vw, 60vw" index={idx} onIndex={setIdx} /></div>
        <div className="vd-thumbs" role="group" aria-label="Choose photo" hidden={list.length < 2} ref={thumbs}>
          {list.map((p, j) => <button key={tab + j} className={`vd-thumb${j === idx ? " on" : ""}`} aria-label={`Show photo ${j + 1}: ${p.caption || ""}`} onClick={() => setIdx(j)}><Img k={p.src} sizes="120px" /></button>)}
        </div>
      </div>
      <aside className="vd-panel">
        <div className="vd-badges"><span className="pill">{v.category || "Vehicle"}</span><AvailBadge v={v} /></div>
        <h1>{v.name}</h1>
        {v.model && <p className="vmodel">{v.model}</p>}
        <ul className="vspecs vd-keyspecs">{SPECS.map(([k, ic, label]) => <li key={k}><Icon n={ic} /><span><small>{label}</small><Spec v={v} k={k} /></span></li>)}</ul>
        <a className="btn btn-wa btn-block" href={waLink(vehicleMsg(v))} target="_blank" rel="noopener"><WaIcon />{off ? "Ask About Availability" : "Book on WhatsApp"}</a>
        <button className="btn btn-line btn-block" onClick={() => book(v.name)}>Send Full Booking Details</button>
        <PriceLink name={v.name} className="block" />
        <a className="vd-call" href={tel}><Icon n="phone" />Call {phoneText}</a>
      </aside>
    </div>

    <div className="vd-body">
      <section className="vd-sec"><h2>About this vehicle</h2><p>{v.description}</p></section>
      <section className="vd-sec"><h2>Specifications</h2>
        <table className="vd-table"><tbody>
          <tr><th>Vehicle</th><td>{v.name}</td></tr>
          <tr><th>Model / year</th><td>{v.model || <span className="ask">Ask us</span>}</td></tr>
          <tr><th>Category</th><td>{v.category || ""}</td></tr>
          {SPECS.map(([k, , label]) => <tr key={k}><th>{label}</th><td><Spec v={v} k={k} /></td></tr>)}
          <tr><th>Availability</th><td>{off ? "Currently unavailable" : "Available for booking"}</td></tr>
        </tbody></table>
      </section>
      <div className="vd-two">
        <section className="vd-sec"><h2><Icon n="seat" />Passenger seating</h2>{seating ? <p>{seating}</p> : <Note>Ask us for the seating layout and the number of passengers this vehicle can carry.</Note>}</section>
        <section className="vd-sec"><h2><Icon n="bag" />Luggage space</h2>{specVal(v, "luggage") ? <p>{specVal(v, "luggage")}</p> : <Note>Ask us how much luggage fits, and tell us how many bags you're bringing.</Note>}</section>
      </div>
      <section className="vd-sec"><h2>Comfort &amp; travel features</h2><ListBlock arr={v.features} empty="Ask us about this vehicle's comfort features." /></section>
      <div className="vd-two">
        <section className="vd-sec"><h2>Suitable journeys</h2>{(v.purposes || []).length ? <div className="tags">{v.purposes.map(s => <span key={s}>{s}</span>)}</div> : <p className="vd-note">Suitable for many kinds of trips. Just ask.</p>}</section>
        <section className="vd-sec"><h2>Popular destinations</h2><ListBlock arr={v.destinations} empty="Available for trips across Sri Lanka." /></section>
      </div>
      <section className="vd-sec"><h2>Exterior photographs</h2>{grid(ext, "exterior")}</section>
      <section className="vd-sec"><h2>Interior photographs</h2>{grid(int, "interior")}</section>
    </div>
  </>);
}
