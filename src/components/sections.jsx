import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Rich, asset, useData, usePageText } from "../lib/data.jsx";
import { FbIcon, Icon, IgIcon, WaIcon } from "../lib/icons.jsx";
import { useUi } from "./Modals.jsx";
import { Chips, Img } from "./ui.jsx";

/* ---------- Home hero: slideshow, intro text, next-slide cards ---------- */
const SLIDE_MS = 6500;
export function Hero({ d }) {
  const { hero, destinations, srcOf, photo } = useData();
  const { book } = useUi();
  const list = (hero || []).filter(h => h && h.img);
  const [cur, setCur] = useState(0);
  const [ready, setReady] = useState({});   // index -> loaded url
  const big = typeof innerWidth !== "undefined" ? (innerWidth > 1300 ? 1920 : innerWidth > 700 ? 1280 : 960) : 1280;
  // Place name: typed in the admin, else the matching destination, else the photo caption
  const named = list.map(h => h.place || (destinations.find(x => x.img === h.img) || {}).name || photo(h.img).caption || "");
  const names = named.map((x, i) => x || `Slide ${i + 1}`);
  const load = i => new Promise(res => {
    if (!list[i] || ready[i]) return res();
    const url = srcOf(list[i].img, big), im = new Image();
    im.onload = () => { setReady(r => ({ ...r, [i]: url })); res(); };
    im.onerror = () => { setReady(r => ({ ...r, [i]: srcOf(list[i].img) })); res(); };
    im.src = url;
  });
  const keyList = list.map(h => h.img).join("|");
  useEffect(() => { setReady({}); setCur(0); }, [keyList]);
  useEffect(() => {
    if (!list.length) return;
    let alive = true;
    load(cur).then(() => alive && load((cur + 1) % list.length));
    const t = setTimeout(() => alive && setCur(c => (c + 1) % list.length), SLIDE_MS);
    return () => { alive = false; clearTimeout(t); };
  }, [cur, keyList]);
  const n = list.length, pad = x => String(x).padStart(2, "0");
  const next = Array.from({ length: Math.min(3, n - 1) }, (_, k) => (cur + k + 1) % n);

  return (
    <section className="hero">
      <div className="hero-slides" aria-hidden="true">
        {list.map((h, i) => <div key={h.img + i} className={`hero-slide${i === cur && ready[i] ? " active" : ""}`} style={ready[i] ? { backgroundImage: `url("${ready[i]}")` } : undefined} />)}
      </div>

      <div className="container hero-grid">
        <div className="hero-inner">
          <span className="hero-badge"><span className="dot" aria-hidden="true" />{d.eyebrow}</span>
          <h1><Rich text={d.title} /></h1>
          <p className="hero-lead"><Rich text={d.text} /></p>
          <div className="hero-actions">
            <Link className="btn btn-gold" to="/tours">Explore Our Tours <Icon n="arrow" /></Link>
            <button className="btn btn-glass" onClick={() => book()}><WaIcon />Book Your Journey</button>
          </div>
        </div>

        {n > 0 && (
          <aside className="hero-side" aria-label="Slideshow">
            <div className="hero-now">
              <span className="hero-count"><b>{pad(cur + 1)}</b> / {pad(n)}</span>
              <small>Now showing</small>
              <strong><Icon n="pin" />{named[cur] || "Sri Lanka"}</strong>
              <div className="hero-dots" role="group" aria-label="Choose slide">
                {list.map((h, i) => <button key={i} className={i === cur ? "active" : ""} aria-label={`Show slide ${i + 1}: ${names[i]}`} onClick={() => setCur(i)}>
                  {i === cur && <span key={cur} style={{ animationDuration: SLIDE_MS + "ms" }} />}</button>)}
              </div>
            </div>
            {next.map((i, k) => (
              <button key={list[i].img + i} className="hero-card" style={{ "--d": k * 90 + "ms" }} onClick={() => setCur(i)} aria-label={`Show ${names[i]}`}>
                <img src={srcOf(list[i].img, 500)} alt="" loading="lazy" />
                <span><small>{k ? "Coming up" : "Next"}</small><b>{names[i]}</b></span>
                <Icon n="arrow" />
              </button>))}
          </aside>)}
      </div>

    </section>
  );
}

/* Top banner on inner pages */
export function PageHero({ d }) {
  const { image: bg, eyebrow, title, text, crumb } = d;
  const { srcOf } = useData();
  const [url, setUrl] = useState(null);
  useEffect(() => {
    const u = srcOf(bg, innerWidth > 1300 ? 1920 : 1280), im = new Image();
    im.onload = () => setUrl(u); im.onerror = () => setUrl(srcOf(bg));
    im.src = u;
  }, [bg, srcOf]);
  return (
    <section className="page-hero" style={url ? { backgroundImage: `url("${url}")` } : undefined}>
      <div className="container">
        <span className="eyebrow">{eyebrow}</span>
        <h1><Rich text={title} /></h1>
        <p><Rich text={text} /></p>
        <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">{crumb}</span></nav>
      </div>
    </section>
  );
}

/* Booking banner with a photo background */
export function CtaBand({ d, children }) {
  const { image: bg, eyebrow, title, text } = d;
  const { srcOf } = useData();
  return (
    <section className="cta-band" style={{ backgroundImage: `url("${srcOf(bg, 1280)}")` }}>
      <div className="container reveal">
        <span className="eyebrow" style={{ color: "#f1d9a3" }}>{eyebrow}</span>
        <h2><Rich text={title} /></h2>
        <p><Rich text={text} /></p>
        <div className="btn-row">{children}</div>
      </div>
    </section>
  );
}

export function BookButton({ service = "", dest = "", className = "btn btn-wa", children }) {
  const { book } = useUi();
  return <button className={className} onClick={() => book(service, dest)}><WaIcon />{children}</button>;
}

/* ---------- Tour packages ---------- */
/* Package data is in public/data/tours.json */
function TourCard({ p, n, delay = 0 }) {
  const { openPackage } = useUi();
  const { waLink, tourMsg } = useData();
  return (
    <article className="pk-card reveal" id={p.id} style={{ "--d": delay + "ms" }}>
      <div className="pk-media">
        <Img k={p.img} alt={p.title} sizes="(max-width:640px) 100vw, (max-width:1100px) 50vw, 25vw" />
        <span className="pk-badge">{p.category}</span>
        <span className="pk-num" aria-hidden="true">{String(n).padStart(2, "0")}</span>
        <span className="pk-dur"><Icon n="clock" />{p.duration}</span>
      </div>
      <div className="pk-body">
        <h3>{p.title}</h3>
        <p className="pk-desc">{p.description}</p>
        <div className="pk-info">
          <Icon n="pin" />
          <div><small>{p.coverLabel || "Destinations"}</small><span>{(p.destinations || []).join(" · ")}</span></div>
        </div>
        {p.highlights && p.highlights.length > 0 && <ul className="pk-hl" aria-label="Highlights">
          {p.highlights.slice(0, 3).map(h => <li key={h}><Icon n="check" />{h}</li>)}
        </ul>}
        {p.travellers && p.travellers.length > 0 && <div className="pk-info">
          <Icon n="users" />
          <div><small>Ideal for</small><span>{p.travellers.join(", ")}</span></div>
        </div>}
        <div className="pk-actions">
          <a className="btn btn-wa" href={waLink(tourMsg(p))} target="_blank" rel="noopener" aria-label={`Enquire about ${p.title} on WhatsApp`}><WaIcon />Enquire on WhatsApp</a>
          <button className="pk-more" onClick={() => openPackage(p.id)}>View Package Details <Icon n="arrow" /></button>
        </div>
      </div>
    </article>
  );
}

/* Package grid. limit = how many to show first; expandable adds a "View All Packages" button. */
export function Packages({ limit, filter = false, expandable = false, children }) {
  const { packages, waLink, customTourMsg } = useData();
  const [cat, setCat] = useState("All");
  const [all, setAll] = useState(false);
  const first = limit || packages.length;
  const shown = packages.map((p, i) => ({ p, n: i + 1 })).filter(x => cat === "All" || x.p.category === cat);
  const list = expandable && !all ? shown.slice(0, first) : shown;
  const cats = ["All", ...new Set(packages.map(p => p.category))];
  return (<>
    {filter && <Chips items={cats} value={cat} onChange={setCat} label="Filter tour packages" />}
    <div className="pk-grid" id="package-grid">
      {list.map(({ p, n }, i) => <TourCard key={p.id} p={p} n={n} delay={(i % 4) * 90} />)}
    </div>
    {(expandable || children) && <div className="pk-more-row reveal">
      {expandable && shown.length > first && <button className="btn btn-primary" aria-expanded={all} aria-controls="package-grid" onClick={() => setAll(a => !a)}>
        {all ? "Show Fewer Packages" : `View All Packages (${shown.length})`}<Icon n={all ? "up" : "arrow"} />
      </button>}
      <a className="btn btn-line" href={waLink(customTourMsg())} target="_blank" rel="noopener"><Icon n="sliders" />Customize Your Tour</a>
      {children}
    </div>}
  </>);
}

/* Full-width "Your Journey, Your Way!" banner below the packages */
export function CustomTourBanner({ d }) {
  const { srcOf, waLink, customTourMsg } = useData();
  if (!d) return null;
  return (
    <section className="pk-banner" style={{ backgroundImage: `url("${srcOf(d.image, 1280)}")` }}>
      <div className="container">
        <div className="pk-banner-box reveal">
          {d.eyebrow && <span className="eyebrow">{d.eyebrow}</span>}
          <h2><Rich text={d.title} /></h2>
          <p><Rich text={d.text} /></p>
          <a className="btn btn-gold" href={waLink(customTourMsg())} target="_blank" rel="noopener"><WaIcon />{d.button || "Plan Your Custom Tour"}</a>
        </div>
      </div>
    </section>
  );
}

/* ---------- Destinations ---------- */
function DestCard({ d }) {
  const { openDestination } = useUi();
  return (
    <Link className="dest-card reveal" to={`/destinations#${d.id}`} aria-label={`Explore ${d.name}`} onClick={e => { e.preventDefault(); openDestination(d.id); }}>
      <Img k={d.img} alt={d.name} sizes="(max-width:640px) 50vw, (max-width:1024px) 33vw, 25vw" />
      <div className="body"><span className="cat">{d.category}</span><h3>{d.name}</h3><p>{d.description}</p><span className="go">Explore <Icon n="arrow" /></span></div>
    </Link>
  );
}

export function DestinationsFeatured({ ids, limit = 8 }) {
  const { destinations } = useData();
  const list = ids ? ids.map(id => destinations.find(d => d.id === id)).filter(Boolean) : destinations.slice(0, limit);
  return <div className="dest-grid feature-first">{list.map(d => <DestCard key={d.id} d={d} />)}</div>;
}


export function DestinationsFull() {
  const { destinations, destinationGroups: G } = useData();
  const { openDestination, openLightbox, book } = useUi();
  const [cat, setCat] = useState("All");
  const cats = [...new Set([...Object.keys(G), ...destinations.map(d => d.category)])];
  const groupName = c => (G[c] && G[c].title) || c;
  const all = destinations.map(d => ({ key: d.img, caption: d.name }));
  return (<>
    <Chips items={["All", ...cats]} value={cat} onChange={setCat} label="Filter destinations" format={groupName} />
    {cats.filter(c => cat === "All" || c === cat).map(c => (
      <section className="dest-group" key={c} aria-label={c}>
        <div className="dest-group-head reveal"><span className="ic"><Icon n={(G[c] && G[c].icon) || "pin"} /></span><div><h2>{groupName(c)}</h2>{G[c] && G[c].text && <p>{G[c].text}</p>}</div></div>
        <div className="dest-list">{destinations.filter(d => d.category === c).map(d => (
          <article className="dest-item reveal" id={d.id} key={d.id}>
            <Img k={d.img} alt={d.name} role="button" tabIndex={0} aria-label={`View larger photo of ${d.name}`}
              onClick={() => openLightbox(all, destinations.indexOf(d))}
              onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLightbox(all, destinations.indexOf(d)); } }} />
            <div className="body">
              <span className="pill">{d.category}</span>
              <h3>{d.name}</h3>
              <p>{d.description}</p>
              <div className="label">Main attractions</div>
              <div className="tags">{d.attractions.map(a => <span key={a}>{a}</span>)}</div>
              <div className="exp"><Icon n="compass" /><span>{d.experience}</span></div>
              <div className="actions">
                <button className="btn btn-primary btn-sm" onClick={() => openDestination(d.id)}>Explore Destination</button>
                <button className="btn btn-wa btn-sm" onClick={() => book(`Trip to ${d.name}`, d.name)}><WaIcon />Plan Trip</button>
              </div>
            </div>
          </article>))}
        </div>
      </section>))}
  </>);
}

/* ---------- Text blocks (from data/pages/*.json) ---------- */
export function SectionHead({ d, left = false, dark = false }) {
  if (!d) return null;
  return (
    <div className={`section-head${left ? " left" : ""} reveal`}>
      {d.eyebrow && <span className="eyebrow">{d.eyebrow}</span>}
      {d.title && <h2><Rich text={d.title} /></h2>}
      {d.text && <p style={dark ? { color: "rgba(255,255,255,.75)" } : undefined}><Rich text={d.text} /></p>}
    </div>
  );
}
export function SplitText({ d, children }) {
  return (
    <div className="split-text reveal">
      <span className="eyebrow">{d.eyebrow}</span>
      <h2><Rich text={d.title} /></h2>
      {(d.paragraphs || []).map((p, i) => <p key={i}><Rich text={p} /></p>)}
      {d.checklist && d.checklist.length > 0 && <ul className="checks">{d.checklist.map(c => <li key={c}><Icon n="check" /><Rich text={c} /></li>)}</ul>}
      {children}
    </div>
  );
}
export function Collage({ d }) {
  const [a, b] = d.images || [];
  return (
    <div className="collage reveal">
      {a && <Img className="c1" k={a.img} alt={a.alt || ""} sizes="(max-width:1024px) 90vw, 45vw" />}
      {b && <Img className="c2" k={b.img} alt={b.alt || ""} sizes="(max-width:1024px) 50vw, 25vw" />}
      {d.badge && <div className="tag"><span className="ic"><Icon n={d.badge.icon || "compass"} /></span><span><b>{d.badge.title}</b><small>{d.badge.text}</small></span></div>}
    </div>
  );
}
export function FeatureList({ items }) {
  return <div className="features">{(items || []).map(f => <div className="feature reveal" key={f.title}><span className="ic"><Icon n={f.icon || "check"} /></span><h3>{f.title}</h3><p><Rich text={f.text} /></p></div>)}</div>;
}
export function Features() {
  const { common } = usePageText("home");
  return <FeatureList items={common.features} />;
}
export function Steps() {
  const { common } = usePageText("home");
  const d = common.steps || {};
  return (
    <section className="section bg-cream">
      <div className="container">
        <SectionHead d={d} />
        <div className="steps">{(d.items || []).map(st => <div className="step reveal" key={st.title}><h3>{st.title}</h3><p><Rich text={st.text} /></p></div>)}</div>
      </div>
    </section>
  );
}

/* ---------- Activity photo collage (photos.json "activities", edited in the admin) ---------- */
export function Activities() {
  const { activities, photos } = useData();
  const { common } = usePageText("home");
  const { openLightbox } = useUi();
  const d = common.activities || {};
  const items = (activities || []).filter(a => a.img && (photos[a.img] || /[/.]/.test(a.img))).map(a => ({ key: a.img, caption: a.title || "" }));
  if (!items.length) return null;
  return (
    <section className="section act-section">
      <div className="container">
        <SectionHead d={d} />
        <div className="act-grid">{items.map((it, i) => (
          <button key={it.key + i} className="reveal" style={{ transitionDelay: `${(i % 5) * 70}ms` }} aria-label={`Open photo: ${it.caption}`} onClick={() => openLightbox(items, i)}>
            <Img k={it.key} alt={it.caption} sizes="(max-width:640px) 50vw, 33vw" />
            {it.caption && <span className="act-cap">{it.caption}</span>}
          </button>))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Reviews (only real reviews from data/reviews.json, added on the admin page) ---------- */
export function Stars({ n = 5, className = "stars" }) {
  const r = Math.max(1, Math.min(5, Math.round(n)));
  return <span className={className} role="img" aria-label={`${r} out of 5 stars`}>{"★".repeat(r)}<span className="off">{"★".repeat(5 - r)}</span></span>;
}
export function ReviewCard({ r }) {
  const { srcOf } = useData();
  return (
    <figure className="review reveal">
      <span className="q" aria-hidden="true">&ldquo;</span>
      <Stars n={r.rating || 5} />
      <blockquote><p>{r.text}</p></blockquote>
      <figcaption className="who">
        <img className="avatar" src={r.photo ? srcOf(r.photo, 500) : asset("images/review-avatar.svg")} alt="" loading="lazy"
          onError={e => { const d = asset("images/review-avatar.svg"); if (!e.currentTarget.src.endsWith("review-avatar.svg")) e.currentTarget.src = d; }} />
        <span><b>{r.name}</b>{r.country && <small><Icon n="pin" />{r.country}</small>}</span>
      </figcaption>
    </figure>
  );
}
export function ReviewInvite({ d = {} }) {
  const { waLink, S } = useData();
  return (
    <div className="review-invite reveal"><div className="stars" aria-hidden="true">★★★★★</div>
      <h3>{d.title || "Travelled with JJ Journeys?"}</h3>
      <p>{d.text || "We'd love to hear about your journey. Share your experience with us and help other travellers discover Sri Lanka with confidence."}</p>
      <div className="btn-row" style={{ justifyContent: "center" }}>
        <a className="btn btn-wa" href={waLink("Hello JJ Journeys! I'd like to share a review of my trip.\n\n*Name:* \n*Country:* \n*Rating (1-5):* \n*My review:* \n\n(I can also send a photo of myself for the website.)")} target="_blank" rel="noopener"><WaIcon />Send Your Review</a>
        {S.facebook && <a className="btn btn-line" href={S.facebook} target="_blank" rel="noopener"><FbIcon />Review on Facebook</a>}
      </div>
    </div>
  );
}
/* Average rating and count, shown on the Reviews page */
export function ReviewSummary() {
  const { reviews } = useData();
  if (!reviews || !reviews.length) return null;
  const avg = reviews.reduce((t, r) => t + (Number(r.rating) || 5), 0) / reviews.length;
  return (
    <div className="review-summary reveal">
      <b>{avg.toFixed(1)}</b>
      <span><Stars n={avg} /><small>Based on {reviews.length} review{reviews.length === 1 ? "" : "s"} from our travellers</small></span>
    </div>
  );
}
/* sortable: visitors choose the order (Reviews page). "Recommended" = the order set on the admin page. */
const REVIEW_SORTS = [
  ["recommended", "Recommended"],
  ["newest", "Newest first"],
  ["high", "Highest rating"],
  ["low", "Lowest rating"],
];
function sortReviews(list, by) {
  const rows = list.map((r, i) => ({ r, i, n: Number(r.rating) || 5 }));
  const cmp = {
    newest: (a, b) => (b.r.added || "").localeCompare(a.r.added || "") || a.i - b.i,
    high: (a, b) => b.n - a.n || a.i - b.i,
    low: (a, b) => a.n - b.n || a.i - b.i,
  }[by];
  return (cmp ? rows.sort(cmp) : rows).map(x => x.r);
}
/* limit = fixed number (home page). pageSize = show that many first, then a "Show More Reviews" button (Reviews page). */
export function Reviews({ limit, invite, sortable = false, pageSize }) {
  const { reviews } = useData();
  const [by, setBy] = useState("recommended");
  const [shown, setShown] = useState(pageSize || 0);
  if (!reviews || !reviews.length) return <ReviewInvite d={invite} />;
  const sorted = sortReviews(reviews, sortable ? by : "recommended");
  const count = limit || (pageSize ? Math.min(shown, sorted.length) : sorted.length);
  const list = sorted.slice(0, count), left = sorted.length - count;
  return (<>
    {sortable && reviews.length > 1 && <div className="review-sort reveal">
      <label htmlFor="review-sort">Sort by</label>
      <select id="review-sort" value={by} onChange={e => { setBy(e.target.value); if (pageSize) setShown(pageSize); }}>
        {REVIEW_SORTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>}
    <div className="reviews" id="review-list" aria-live="polite">{list.map((r, i) => <ReviewCard key={r.id || i} r={r} />)}</div>
    {pageSize && !limit && sorted.length > pageSize && <div className="btn-row mt-40" style={{ justifyContent: "center" }}>
      {left > 0
        ? <button className="btn btn-primary" aria-controls="review-list" onClick={() => setShown(n => n + pageSize)}>Show More Reviews ({left})<Icon n="arrow" /></button>
        : <button className="btn btn-line" aria-controls="review-list" onClick={() => { setShown(pageSize); document.getElementById("review-list")?.scrollIntoView({ block: "start" }); }}>Show Fewer Reviews<Icon n="up" /></button>}
    </div>}
  </>);
}

/* ---------- Home photo gallery ---------- */
export function Gallery() {
  const { gallery, photos, photo, destinations } = useData();
  const { openLightbox } = useUi();
  const items = (gallery || []).filter(k => photos[k] || /[/.]/.test(k)).map(k => ({
    key: k,
    caption: photo(k).caption || (destinations.find(d => d.img === k) || {}).name || (photo(k).title || "").replace(/\.(jpe?g|png)$/i, "").replace(/_/g, " "),
  }));
  return (
    <div className="gallery">{items.map((it, i) => (
      <button key={it.key + i} aria-label={`Open photo: ${it.caption}`} onClick={() => openLightbox(items, i)}>
        <Img k={it.key} alt={it.caption} sizes="(max-width:640px) 50vw, 25vw" /><span className="zoom"><Icon n="zoom" /></span>
      </button>))}
    </div>
  );
}

/* ---------- Photo credits (Wikimedia Commons photos only) ---------- */
export function Credits() {
  const { photos } = useData();
  return (
    <div className="credits">{Object.entries(photos).filter(([, p]) => p.page).map(([k, p]) => (
      <div className="credit" key={k}><Img k={k} alt={p.title} sizes="96px" />
        <div><b>{p.title}</b><br />By {p.artist || "Unknown"}, {p.licenseUrl ? <a href={p.licenseUrl} target="_blank" rel="noopener">{p.license}</a> : p.license}, via <a href={p.page} target="_blank" rel="noopener">Wikimedia Commons</a></div>
      </div>))}
    </div>
  );
}

export function MapEmbed() {
  const { S } = useData();
  return <div className="map-wrap"><iframe src={S.mapEmbed} title={`Map: JJ Journeys service area, ${S.location}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen /></div>;
}

export function ContactCards() {
  const { S, waLink, tel, phoneText } = useData();
  return (
    <div className="contact-cards">
      <a className="c-card" href={waLink("Hello JJ Journeys!")} target="_blank" rel="noopener"><span className="ic wa"><WaIcon /></span><span><small>WhatsApp</small><b>{S.whatsappDisplay}</b></span></a>
      <a className="c-card" href={tel}><span className="ic"><Icon n="phone" /></span><span><small>Phone</small><b>{phoneText}</b></span></a>
      <a className="c-card" href={S.facebook} target="_blank" rel="noopener"><span className="ic fb"><FbIcon /></span><span><small>Follow us</small><b>Facebook page</b></span></a>
      {S.instagram && <a className="c-card" href={S.instagram} target="_blank" rel="noopener"><span className="ic ig"><IgIcon /></span><span><small>Follow us</small><b>Instagram</b></span></a>}
      <div className="c-card"><span className="ic"><Icon n="pin" /></span><span><small>Service location</small><b>{S.location}</b><small>{S.serviceArea}</small></span></div>
      <div className="c-card"><span className="ic"><Icon n="chat" /></span><span><small>Business name</small><b>{S.name}</b></span></div>
    </div>
  );
}
