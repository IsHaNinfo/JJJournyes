/* Pop-ups (booking form, tour package, destination), the photo viewer (lightbox)
   and the WhatsApp forms. Any component can open them with useUi(). */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useData } from "../lib/data.jsx";
import { Icon, WaIcon } from "../lib/icons.jsx";
import { Img } from "./ui.jsx";

const UiCtx = createContext(null);
export const useUi = () => useContext(UiCtx);

export function UiProvider({ children }) {
  const [modal, setModal] = useState(null);        // { type, ... }
  const [lb, setLb] = useState(null);              // { list:[{key,caption}], index }
  const lastFocus = useRef(null);
  const remember = () => { lastFocus.current = document.activeElement; };
  const restore = () => { const f = lastFocus.current; if (f && f.focus) f.focus({ preventScroll: true }); };

  const ui = {
    book: useCallback((service = "", dest = "", extra = {}) => { if (!lastFocus.current) remember(); setModal({ type: "booking", service, dest, extra, key: Date.now() }); }, []),
    openPackage: useCallback(id => { remember(); setModal({ type: "package", id }); }, []),
    openDestination: useCallback(id => { remember(); setModal({ type: "destination", id }); }, []),
    openLightbox: useCallback((list, index = 0) => { remember(); setLb({ list, index }); }, []),
  };
  const closeModal = () => { setModal(null); restore(); lastFocus.current = null; };
  const closeLb = () => { setLb(null); restore(); lastFocus.current = null; };

  useEffect(() => {
    document.body.style.overflow = modal || lb ? "hidden" : "";
    const onKey = e => { if (e.key === "Escape") { if (lb) closeLb(); else if (modal) closeModal(); } };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  return (
    <UiCtx.Provider value={ui}>
      {children}
      <Modal modal={modal} onClose={closeModal} />
      <Lightbox state={lb} setState={setLb} onClose={closeLb} />
    </UiCtx.Provider>
  );
}

/* ---------- Modal ---------- */
function Modal({ modal, onClose }) {
  const [shown, setShown] = useState(null);
  const boxRef = useRef(null);
  useEffect(() => { if (modal) setShown(modal); }, [modal]);
  useEffect(() => {
    if (!modal || !boxRef.current) return;
    { const sc = boxRef.current.querySelector(".modal-content"); if (sc) sc.scrollTop = 0; }
    const t = setTimeout(() => {
      const f = boxRef.current && boxRef.current.querySelector(".modal-content input, .modal-content select, .modal-content .btn");
      (f || boxRef.current.querySelector(".modal-close")).focus({ preventScroll: true });
    }, 60);
    return () => clearTimeout(t);
  }, [modal]);
  const m = modal || shown;
  const label = !m ? "" : m.type === "booking" ? "Booking form" : m.type === "package" ? "Tour package" : "Destination";
  return (
    <div className={`modal${modal ? " open" : ""}`} aria-hidden={!modal}>
      <div className="modal-bg" onClick={onClose} />
      <div className="modal-box" role="dialog" aria-modal="true" aria-label={label} ref={boxRef}>
        <button className="modal-close" aria-label="Close" onClick={onClose}><Icon n="close" /></button>
        <div className="modal-content">
          {m && m.type === "booking" && <BookingModal key={m.key} service={m.service} dest={m.dest} extra={m.extra} />}
          {m && m.type === "package" && <PackageDetail id={m.id} onClose={onClose} />}
          {m && m.type === "destination" && <DestinationDetail id={m.id} onClose={onClose} />}
        </div>
      </div>
    </div>
  );
}

function BookingModal({ service, dest, extra = {} }) {
  return (
    <div className="modal-body">
      <div className="modal-head"><span className="ic"><WaIcon /></span><div><h3>Book Your Journey</h3><p>Fill in the details and we'll reply on WhatsApp.</p></div></div>
      <BookingForm id="bk" service={service} dest={dest} date={extra.date} pax={extra.pax} />
    </div>
  );
}

function PackageDetail({ id, onClose }) {
  const { packages, destinations, waLink, tourMsg, customizeMsg } = useData();
  const { openLightbox } = useUi();
  const p = packages.find(x => x.id === id);
  if (!p) return null;
  const photos = [p.img, ...(p.gallery || [])];
  const named = k => (destinations.find(d => d.img === k) || {}).name || p.title;
  const enlarge = i => openLightbox(photos.map(k => ({ key: k, caption: named(k) })), i);
  const days = (p.itinerary || []).map(s => typeof s === "string" ? { title: s } : s);
  return (<>
    <div className={`pkd-gallery n${Math.min(photos.length, 4)}`}>
      {photos.slice(0, 4).map((k, i) => (
        <button key={k + i} className={`pkd-ph${i === 0 ? " main" : ""}`} onClick={() => enlarge(i)} aria-label={`View larger photo: ${named(k)}`}>
          <Img k={k} alt="" sizes={i === 0 ? "720px" : "240px"} />
          {i === 3 && photos.length > 4 && <span className="pkd-count">+{photos.length - 4}</span>}
        </button>))}
    </div>
    <div className="modal-body">
      <span className="pill">{p.category}</span>
      <h3 style={{ fontSize: "2rem", margin: "12px 0 10px" }}>{p.title}</h3>
      <p>{p.description}</p>
      <div className="detail-meta">
        <div><small>Suggested duration</small><b>{p.duration}</b></div>
        {p.travellers && p.travellers.length > 0 && <div><small>Ideal for</small><b>{p.travellers.join(", ")}</b></div>}
      </div>
      <h4 style={{ marginBottom: 10 }}>{p.coverLabel || "Destinations covered"}</h4>
      <div className="tags" style={{ marginBottom: 24 }}>{(p.destinations || []).map(d => <span key={d}>{d}</span>)}</div>
      {p.highlights && p.highlights.length > 0 && <>
        <h4 style={{ marginBottom: 12 }}>Highlights</h4>
        <ul className="pkd-hl">{p.highlights.map(h => <li key={h}><Icon n="check" />{h}</li>)}</ul>
      </>}
      {days.length > 0 && <>
        <h4 style={{ marginBottom: 14 }}>{p.id === "airport" ? "How it works" : "Suggested day-by-day itinerary"}</h4>
        <ol className="pkd-days">{days.map((s, i) => (
          <li key={i}><span className="pkd-day">{s.day || `Day ${i + 1}`}</span><div><b>{s.title}</b>{s.text && <p>{s.text}</p>}</div></li>))}
        </ol>
      </>}
      <p style={{ fontSize: ".9rem", color: "var(--muted)" }}>Every itinerary can be changed to suit your dates, interests and budget. Ask us on WhatsApp for rates.</p>
      <div className="modal-actions">
        <a className="btn btn-wa" href={waLink(tourMsg(p))} target="_blank" rel="noopener"><WaIcon />Enquire on WhatsApp</a>
        <a className="btn btn-line" href={waLink(customizeMsg(p))} target="_blank" rel="noopener"><Icon n="sliders" />Customize Your Tour</a>
        <button className="btn btn-line" onClick={onClose}>Close</button>
      </div>
    </div>
  </>);
}

function DestinationDetail({ id, onClose }) {
  const { destinations } = useData();
  const { book } = useUi();
  const d = destinations.find(x => x.id === id);
  if (!d) return null;
  return (<>
    <Img k={d.img} alt={d.name} className="detail-img" sizes="720px" />
    <div className="modal-body">
      <span className="pill">{d.category}</span>
      <h3 style={{ fontSize: "2rem", margin: "12px 0 10px" }}>{d.name}</h3>
      <p>{d.description}</p>
      <h4 style={{ margin: "22px 0 10px" }}>Main attractions</h4>
      <div className="tags">{d.attractions.map(a => <span key={a}>{a}</span>)}</div>
      <div className="exp"><Icon n="compass" /><span><b>Suggested experience:</b> {d.experience}</span></div>
      <div className="modal-actions">
        <button className="btn btn-wa" onClick={() => book(`Trip to ${d.name}`, d.name)}><WaIcon />Plan a Trip to {d.name}</button>
        <Link className="btn btn-line" to={`/destinations#${d.id}`} onClick={onClose}>All destinations</Link>
      </div>
    </div>
  </>);
}

/* ---------- Lightbox (photo viewer) ---------- */
function Lightbox({ state, setState, onClose }) {
  const { photo, srcOf } = useData();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const closeRef = useRef(null);
  const x0 = useRef(null);
  const open = !!state;
  const n = state ? state.list.length : 0;
  const go = d => setState(s => s && { ...s, index: (s.index + d + s.list.length) % s.list.length });
  const it = state ? state.list[state.index] : null;
  useEffect(() => { setLoading(true); setFailed(false); }, [it && it.key]);
  useEffect(() => { if (open && closeRef.current) closeRef.current.focus(); }, [open]);
  useEffect(() => {
    if (!open) return;
    const k = e => { if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [open]);
  const ph = it ? photo(it.key) : {};
  return (
    <div className={`lightbox${open ? " open" : ""}${open && loading ? " loading" : ""}`} role="dialog" aria-modal="true" aria-label="Photo viewer" aria-hidden={!open}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      onTouchStart={e => { x0.current = e.touches[0].clientX; }}
      onTouchEnd={e => { if (x0.current === null) return; const dx = e.changedTouches[0].clientX - x0.current; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); x0.current = null; }}>
      <span className="lb-spinner" />
      <figure>
        {it && <img src={srcOf(it.key)} alt={it.caption} style={{ opacity: loading ? 0.3 : 1 }}
          onLoad={() => setLoading(false)} onError={() => { setLoading(false); setFailed(true); }} />}
        <figcaption>{failed ? "Sorry, this photo could not be loaded." : <>{it && it.caption}{ph.artist && !it.noCredit && <small>Photo: {ph.artist} / {ph.license}</small>}</>}</figcaption>
      </figure>
      <button className="lb-btn lb-close" aria-label="Close" ref={closeRef} onClick={onClose}><Icon n="close" /></button>
      {n > 1 && <>
        <button className="lb-btn lb-prev" aria-label="Previous photo" onClick={() => go(-1)}><Icon n="left" /></button>
        <button className="lb-btn lb-next" aria-label="Next photo" onClick={() => go(1)}><Icon n="arrow" /></button>
      </>}
    </div>
  );
}

/* ---------- WhatsApp forms ---------- */
function useWaForm(requiredNames) {
  const { waLink } = useData();
  const [invalid, setInvalid] = useState({});
  const [status, setStatus] = useState(null);
  const formRef = useRef(null);
  const check = () => {
    const f = formRef.current, bad = {};
    let first = null;
    requiredNames.forEach(n => {
      const el = f.elements[n];
      const isBad = !String(el.value).trim() || (el.type === "number" && Number(el.value) < 1);
      if (isBad) { bad[n] = true; if (!first) first = el; }
    });
    setInvalid(bad);
    if (first) first.focus();
    return !first;
  };
  const onInput = e => { if (invalid[e.target.name] && String(e.target.value).trim()) setInvalid(v => ({ ...v, [e.target.name]: false })); };
  const send = text => {
    const url = waLink(text);
    const w = window.open(url, "_blank", "noopener");
    setStatus({ url, blocked: w === null });
  };
  const fieldCls = (n, extra = "") => `field${extra ? " " + extra : ""}${invalid[n] ? " invalid" : ""}`;
  const statusEl = (
    <div className={`form-status${status ? " show ok" : ""}`} role="status" aria-live="polite">
      {status && (status.blocked
        ? <>Your browser blocked the new window. <a href={status.url} target="_blank" rel="noopener" style={{ textDecoration: "underline", fontWeight: 600 }}>Tap here to open WhatsApp</a>.</>
        : <>Opening WhatsApp... Just press <b>Send</b> to finish your enquiry. <a href={status.url} target="_blank" rel="noopener" style={{ textDecoration: "underline" }}>Didn't open?</a></>)}
    </div>
  );
  return { formRef, check, onInput, send, fieldCls, invalid, statusEl };
}

export function BookingForm({ id = "bf", service = "", dest = "", date = "", pax = "" }) {
  const { vehicles, packages, S } = useData();
  const f = useWaForm(["name", "service", "date", "pax", "pickup"]);
  const today = new Date().toISOString().slice(0, 10);
  const preset = service || new URLSearchParams(location.search).get("book") || "";
  const known = vehicles.some(v => v.name === preset) || packages.some(p => p.title === preset) || preset === "Not sure yet - please advise";
  const onSubmit = e => {
    e.preventDefault();
    if (!f.check()) return;
    const d = Object.fromEntries(new FormData(e.target));
    const date = d.date ? new Date(d.date + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";
    f.send([
      "Hello JJ Journeys! I would like to make a booking enquiry.", "",
      `*Name:* ${d.name}`, `*Vehicle / Tour:* ${d.service}`, `*Travel date:* ${date}`,
      `*Passengers:* ${d.pax}`, `*Pickup location:* ${d.pickup}`,
      `*Destination:* ${d.dest || "To be discussed"}`, `*Additional requirements:* ${d.notes || "None"}`,
      "", "(Sent from the JJ Journeys website)"
    ].join("\n"));
  };
  const inv = n => f.invalid[n] ? { "aria-invalid": true } : {};
  return (
    <form className="book-form" noValidate ref={f.formRef} onSubmit={onSubmit} onInput={f.onInput}>
      <div className="form-grid">
        <div className={f.fieldCls("name")}><label htmlFor={`${id}-name`}>Your name</label><input id={`${id}-name`} name="name" autoComplete="name" required placeholder="Full name" {...inv("name")} /><span className="err-msg">Please enter your name.</span></div>
        <div className={f.fieldCls("service")}><label htmlFor={`${id}-service`}>Vehicle or tour</label>
          <select id={`${id}-service`} name="service" required defaultValue={preset} {...inv("service")}>
            <option value="">Choose a vehicle or tour</option>
            <optgroup label="Vehicles">{vehicles.filter(v => v.available !== false).map(v => <option key={v.id}>{v.name}</option>)}</optgroup>
            <optgroup label="Tour packages">{packages.map(p => <option key={p.id}>{p.title}</option>)}</optgroup>
            <optgroup label="Other"><option>Not sure yet - please advise</option>{preset && !known && <option>{preset}</option>}</optgroup>
          </select><span className="err-msg">Please choose an option.</span></div>
        <div className={f.fieldCls("date")}><label htmlFor={`${id}-date`}>Travel date</label><input id={`${id}-date`} name="date" type="date" min={today} defaultValue={date} required {...inv("date")} /><span className="err-msg">Please choose a date.</span></div>
        <div className={f.fieldCls("pax")}><label htmlFor={`${id}-pax`}>Number of passengers</label><input id={`${id}-pax`} name="pax" type="number" min="1" max="60" inputMode="numeric" defaultValue={pax} required placeholder="e.g. 2" {...inv("pax")} /><span className="err-msg">Please enter the number of passengers.</span></div>
        <div className={f.fieldCls("pickup")}><label htmlFor={`${id}-pickup`}>Pickup location</label><input id={`${id}-pickup`} name="pickup" required placeholder="Hotel, city or airport" {...inv("pickup")} /><span className="err-msg">Please enter a pickup location.</span></div>
        <div className="field"><label htmlFor={`${id}-dest`}>Destination <span className="opt">(optional)</span></label><input id={`${id}-dest`} name="dest" defaultValue={dest} placeholder="Where would you like to go?" /></div>
        <div className="field full"><label htmlFor={`${id}-notes`}>Additional requirements <span className="opt">(optional)</span></label><textarea id={`${id}-notes`} name="notes" placeholder="Flight number, child seats, number of days, hotel preferences..." /></div>
      </div>
      <button className="btn btn-wa btn-block" type="submit" style={{ marginTop: 22 }}><WaIcon />Send Booking on WhatsApp</button>
      <p className="form-note"><WaIcon />Your message opens in WhatsApp, ready to send to {S.whatsappDisplay}.</p>
      {f.statusEl}
    </form>
  );
}

export function EnquiryForm() {
  const f = useWaForm(["name", "message"]);
  const onSubmit = e => {
    e.preventDefault();
    if (!f.check()) return;
    const d = Object.fromEntries(new FormData(e.target));
    f.send(["Hello JJ Journeys! I have an enquiry.", "", `*Name:* ${d.name}`, d.contact ? `*Contact:* ${d.contact}` : "", `*Message:* ${d.message}`, "", "(Sent from the JJ Journeys website)"].filter(x => x !== "").join("\n"));
  };
  return (
    <form noValidate ref={f.formRef} onSubmit={onSubmit} onInput={f.onInput}>
      <div className="form-grid">
        <div className={f.fieldCls("name")}><label htmlFor="enq-name">Your name</label><input id="enq-name" name="name" autoComplete="name" required placeholder="Full name" /><span className="err-msg">Please enter your name.</span></div>
        <div className="field"><label htmlFor="enq-contact">Email or phone <span className="opt">(optional)</span></label><input id="enq-contact" name="contact" placeholder="How can we reach you?" /></div>
        <div className={f.fieldCls("message", "full")}><label htmlFor="enq-msg">Message</label><textarea id="enq-msg" name="message" required placeholder="How can we help?" /><span className="err-msg">Please write a message.</span></div>
      </div>
      <button className="btn btn-primary btn-block" type="submit" style={{ marginTop: 22 }}><WaIcon />Send Message on WhatsApp</button>
      {f.statusEl}
    </form>
  );
}
