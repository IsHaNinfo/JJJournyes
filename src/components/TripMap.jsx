/* Interactive trip planner: choose a vehicle and a pickup point, tap places on
   the Sri Lanka map, and the vehicle drives the route stop by stop.
   Distances and times are rough estimates (straight line x road factor). */
import { useEffect, useRef, useState } from "react";
import { useData } from "../lib/data.jsx";
import { ICONS, Icon, WaIcon } from "../lib/icons.jsx";
import { ISLAND, MAIN, MAP, project } from "../lib/srilanka.js";
import { Img } from "./ui.jsx";
import { vPhotos } from "./vehicles.jsx";

const R = 14;                 // pin photo radius (map units)
// Rough estimates: straight-line distance x road factor, at an average speed.
// Hill-country roads wind a lot, so they are longer and slower.
const ROAD = [1.35, 1.5, 1.7], SPEED = [40, 35, 30];   // index = how many ends are in the hill country
const MAX_STOPS = 12;
const CENTER = [MAP.w / 2, MAP.h / 2];

const toRad = d => d * Math.PI / 180;
function kmBetween(a, b) {
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
const roundKm = k => Math.max(5, Math.round(k / 5) * 5);
const fmtTime = h => {
  const m = Math.max(10, Math.round(h * 6) * 10), H = Math.floor(m / 60), M = m % 60;
  return H ? `${H} h${M ? ` ${M} min` : ""}` : `${M} min`;
};
const bigTime = h => {
  const m = Math.max(10, Math.round(h * 6) * 10);
  if (m < 90) return [String(m), "Min"];
  const v = Math.round(h * 2) / 2;
  return [String(v).replace(".5", "½"), v === 1 ? "Hr" : "Hrs"];
};
const curve = (a, b, i) => {
  const s = (i % 2 ? 1 : -1) * 0.18, dx = b[0] - a[0], dy = b[1] - a[1];
  return `M${a[0]} ${a[1]}Q${(a[0] + b[0]) / 2 - dy * s} ${(a[1] + b[1]) / 2 + dx * s} ${b[0]} ${b[1]}`;
};
const shortName = n => n.replace(/ National Park$/, "");
const wait = ms => new Promise(r => setTimeout(r, ms));
const reduceMotion = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const SvgIcon = ({ n, size = 16 }) => (
  <svg x={-size / 2} y={-size / 2} width={size} height={size} viewBox="0 0 24 24" className="tm-svgi" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[n] }} />
);

export default function TripMap() {
  const { destinations, vehicles, tripStarts, reviews, srcOf, waLink, S } = useData();
  const places = destinations.filter(d => d.lat && d.lng);
  const vlist = vehicles.filter(v => v.available !== false);
  const [vid, setVid] = useState((vlist[0] || vehicles[0] || {}).id);
  const v = vehicles.find(x => x.id === vid) || vlist[0];
  const starts = tripStarts && tripStarts.length ? tripStarts : [{ id: "airport", name: "Colombo Airport (Katunayake)", lat: 7.1808, lng: 79.8841 }];
  const [startId, setStartId] = useState(starts[0].id);
  const start = starts.find(s => s.id === startId) || starts[0];
  const [stops, setStops] = useState([]);
  const [pos, setPos] = useState(null);          // vehicle position while driving; null = parked at the last stop
  const [activeLeg, setActiveLeg] = useState(-1);
  const legRefs = useRef([]);
  const run = useRef(0);
  const pending = useRef(null);

  const pts = [{ ...start, xy: project(start.lat, start.lng) },
    ...stops.map(id => places.find(p => p.id === id)).filter(Boolean).map(d => ({ ...d, xy: project(d.lat, d.lng) }))];
  const legs = pts.slice(1).map((b, i) => {
    const a = pts[i], hill = (a.category === "Hill Country") + (b.category === "Hill Country");
    const km = roundKm(kmBetween(a, b) * ROAD[hill]);
    return { from: a, to: b, km, h: km / SPEED[hill], d: curve(a.xy, b.xy, i) };
  });
  const totalKm = legs.reduce((s, l) => s + l.km, 0), totalH = legs.reduce((s, l) => s + l.h, 0);
  const end = pts[pts.length - 1].xy;
  const carXY = pos || end;
  const carPhoto = v && vPhotos(v)[0];

  const stop = () => { run.current++; setActiveLeg(-1); };
  async function drive(from) {
    const token = ++run.current, rm = reduceMotion();
    for (let i = from; i < legRefs.current.length; i++) {
      const p = legRefs.current[i]; if (!p) continue;
      setActiveLeg(i);
      const L = p.getTotalLength(), dur = rm ? 0 : Math.min(3400, Math.max(1000, L * 13));
      await new Promise(res => {
        const t0 = performance.now();
        const step = now => {
          if (run.current !== token) return res();
          const f = dur ? Math.min(1, (now - t0) / dur) : 1, e = f < .5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
          const pt = p.getPointAtLength(e * L); setPos([pt.x, pt.y]);
          if (f < 1) requestAnimationFrame(step); else res();
        };
        requestAnimationFrame(step);
      });
      if (run.current !== token) return;
      await wait(rm ? 0 : 500);
      if (run.current !== token) return;
    }
    setPos(null); setActiveLeg(-1);
  }
  // Start driving after the new route has been drawn
  useEffect(() => {
    legRefs.current.length = legs.length;
    if (pending.current !== null) { const f = pending.current; pending.current = null; drive(f); }
  });
  useEffect(() => () => { run.current++; }, []);

  const toggle = id => {
    const i = stops.indexOf(id);
    if (i >= 0) { stop(); setPos(null); setStops(stops.filter(s => s !== id)); return; }
    if (stops.length >= MAX_STOPS) return;
    run.current++; setPos(end); pending.current = stops.length; setStops([...stops, id]);
  };
  const play = () => { if (!legs.length) return; setPos(pts[0].xy); pending.current = 0; setStops([...stops]); };
  const clear = () => { stop(); setPos(null); setStops([]); };
  const changeStart = id => { stop(); setPos(null); setStartId(id); };
  const pinKey = (e, id) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(id); } };

  const route = [start.name, ...pts.slice(1).map(p => p.name)].join(" → ");
  const msg = v ? `Hello JJ Journeys, I am interested in booking the ${v.name}. Please provide availability and rental details.\n\n*Pickup:* ${start.name}${stops.length ? `\n*Route:* ${route}\n*Estimated distance:* about ${totalKm} km` : ""}\n\n(Planned on the JJ Journeys website trip map)` : "Hello JJ Journeys!";
  const vr = (reviews || []).filter(r => v && r.vehicle && (r.vehicle === v.id || r.vehicle === v.name));

  return (
    <div className="tripmap">
      {/* 1 + 2: vehicle and pickup */}
      <div className="tm-card tm-top">
        <div className="tm-step"><span className="n">1</span><h3>Choose your vehicle</h3></div>
        <div className="tm-vehicles" role="radiogroup" aria-label="Vehicle">
          {vlist.map(x => {
            const ph = vPhotos(x)[0];
            return (
              <button key={x.id} role="radio" aria-checked={x.id === vid} className={`tm-veh${x.id === vid ? " on" : ""}`} onClick={() => setVid(x.id)}>
                {ph ? <Img k={ph.src} alt="" sizes="80px" /> : <span className="ph err" />}
                <span><b>{x.name}</b><small>{x.category}</small></span>
              </button>);
          })}
        </div>
        <div className="tm-step"><span className="n">2</span><h3>Pickup point</h3></div>
        <label className="sr-only" htmlFor="tm-start">Pickup point</label>
        <select id="tm-start" className="tm-select" value={startId} onChange={e => changeStart(e.target.value)}>
          {starts.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>

      {/* The map */}
      <div className="tm-map">
        <svg viewBox={`0 0 ${MAP.w} ${MAP.h}`} role="group" aria-label="Map of Sri Lanka. Choose places to visit.">
          <defs>
            <radialGradient id="tmSea" cx="50%" cy="50%" r="55%">
              <stop offset="0" stopColor="#cfe8f0" /><stop offset=".6" stopColor="#e6f3f7" /><stop offset="1" stopColor="#e6f3f7" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="tmLand" x1="0" y1="0" x2=".4" y2="1">
              <stop offset="0" stopColor="#cfe3bf" /><stop offset=".55" stopColor="#b5d3a1" /><stop offset="1" stopColor="#a5c98f" />
            </linearGradient>
            <filter id="tmShadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#0b2e24" floodOpacity=".18" /></filter>
            <filter id="tmPinShadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#0b2e24" floodOpacity=".35" /></filter>
            <clipPath id="tmClip" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".5" /></clipPath>
            <path id="tmIsland" d={ISLAND} />
            <path id="tmMain" d={MAIN} />
          </defs>

          <ellipse cx={CENTER[0]} cy={CENTER[1]} rx={MAP.w * .62} ry={MAP.h * .52} fill="url(#tmSea)" />
          <g className="tm-contours">
            {[1.06, 1.13, 1.21, 1.3, 1.4].map(s => (
              <use key={s} href="#tmMain" transform={`translate(${CENTER[0]} ${CENTER[1]}) scale(${s}) translate(${-CENTER[0]} ${-CENTER[1]})`} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
          <text className="tm-sea" x={MAP.w - 18} y={150} textAnchor="end">Bay of Bengal</text>
          <text className="tm-sea" x={14} y={MAP.h * .84}><tspan>Laccadive</tspan><tspan x={14} dy="18">Sea</tspan></text>
          <text className="tm-sea" x={MAP.w * .62} y={MAP.h - 14} textAnchor="middle">Indian Ocean</text>
          <g className="tm-north" transform={`translate(${MAP.w - 34} 40)`}><path d="M0-16 6 6 0 2-6 6z" /><text y="20" textAnchor="middle">N</text></g>

          <use href="#tmIsland" className="tm-land" fill="url(#tmLand)" filter="url(#tmShadow)" />

          {/* route */}
          {legs.map((l, i) => <path key={"b" + i} d={l.d} className="tm-route-bg" />)}
          {legs.map((l, i) => <path key={"r" + i} d={l.d} ref={el => { legRefs.current[i] = el; }} className={`tm-route${i === activeLeg ? " active" : ""}`} />)}

          {/* pickup point */}
          <g className="tm-start" transform={`translate(${pts[0].xy[0]} ${pts[0].xy[1]})`}>
            <circle r="13" /><g className="tm-start-i"><SvgIcon n={start.id === "airport" ? "plane" : "pin"} size={15} /></g>
            <text className="tm-label show" x="-18" y="4" textAnchor="end">{start.id === "airport" ? "Airport" : start.name}</text>
          </g>

          {/* destinations */}
          {[...places].sort((a, b) => stops.includes(a.id) - stops.includes(b.id)).map(d => {
            const [x, y] = project(d.lat, d.lng), n = stops.indexOf(d.id);
            return (
              <g key={d.id} transform={`translate(${x} ${y})`}>
                <g className={`tm-pin${n >= 0 ? " on" : ""}`} role="button" tabIndex={0} aria-pressed={n >= 0}
                  aria-label={`${n >= 0 ? "Remove" : "Add"} ${d.name}${n >= 0 ? ` (stop ${n + 1})` : ""}`}
                  onClick={() => toggle(d.id)} onKeyDown={e => pinKey(e, d.id)}>
                  <circle r={R + 3.5} className="tm-pin-ring" filter="url(#tmPinShadow)" />
                  <image href={srcOf(d.img, 500)} x={-R} y={-R} width={R * 2} height={R * 2} clipPath="url(#tmClip)" preserveAspectRatio="xMidYMid slice" />
                  {n >= 0 && <g className="tm-num" transform={`translate(${R} ${-R})`}><circle r="8.5" /><text y="3.6">{n + 1}</text></g>}
                  {n < 0 && <text className="tm-label" y={R + 15}>{shortName(d.name)}</text>}
                </g>
              </g>);
          })}

          {/* names of the chosen places, drawn above every pin */}
          <g aria-hidden="true">{stops.map(id => places.find(p => p.id === id)).filter(Boolean).map(d => {
            const [x, y] = project(d.lat, d.lng);
            return <text key={d.id} className="tm-label show" x={x} y={y + R + 15}>{shortName(d.name)}</text>;
          })}</g>

          {/* the vehicle */}
          {v && (
            <g className="tm-car" transform={`translate(${carXY[0]} ${carXY[1]})`} aria-hidden="true">
              {pos && <circle r="21" className="tm-pulse" />}
              <circle r="19" className="tm-car-ring" filter="url(#tmPinShadow)" />
              {carPhoto ? <image href={srcOf(carPhoto.src, 500)} x="-16" y="-16" width="32" height="32" clipPath="url(#tmClip)" preserveAspectRatio="xMidYMid slice" />
                : <g className="tm-start-i"><SvgIcon n="car" size={18} /></g>}
            </g>)}
        </svg>
        {!stops.length && <p className="tm-hint"><Icon n="pin" />Tap a place on the map to start your journey</p>}
      </div>

      {/* 3: places, summary, send */}
      <div className="tm-card tm-bot">
        <div className="tm-step"><span className="n">3</span><h3>Places to visit</h3></div>
        <p className="tm-help">Tap places on the map or here, in the order you'd like to visit them.</p>
        <div className="tm-places">
          {places.map(d => {
            const n = stops.indexOf(d.id);
            return <button key={d.id} className={`tm-place${n >= 0 ? " on" : ""}`} aria-pressed={n >= 0} onClick={() => toggle(d.id)}>
              {n >= 0 && <span className="n">{n + 1}</span>}{shortName(d.name)}</button>;
          })}
        </div>
        <div className="tm-summary" aria-live="polite">
          {legs.length ? <><b>{legs.length} {legs.length > 1 ? "stops" : "stop"}</b><span>about {totalKm} km</span><span>about {fmtTime(totalH)} driving</span></>
            : <span>No places chosen yet</span>}
        </div>
        <div className="tm-actions">
          <button className="btn btn-line btn-sm" onClick={play} disabled={!legs.length}><Icon n="play" />Play route</button>
          <button className="btn btn-line btn-sm" onClick={clear} disabled={!legs.length}><Icon n="reset" />Clear</button>
        </div>
        <a className="btn btn-wa btn-block" href={waLink(msg)} target="_blank" rel="noopener"><WaIcon />Send this trip on WhatsApp</a>
        <p className="tm-note">Distances and driving times are rough estimates. The real time depends on the road and traffic, and we'll confirm your route with you on WhatsApp ({S.whatsappDisplay}).</p>
      </div>

      {/* journey cards + reviews */}
      <div className="tm-legs">
        <h3 className="tm-legs-title">{v ? <>Your journey in the <em>{v.name}</em></> : "Your journey"}</h3>
        {legs.length ? (
          <ol className="tm-leg-list">
            {legs.map((l, i) => {
              const [big, unit] = bigTime(l.h);
              return (
                <li key={l.to.id + i} className={`tm-leg${i === activeLeg ? " active" : ""}`}>
                  <div className="tm-shot"><Img k={l.to.img} alt={l.to.name} sizes="260px" /><span className="tm-big">{big}</span></div>
                  <span className="tm-unit">{unit}</span>
                  <b>{l.to.name}</b>
                  <small>from {shortName(l.from.id === start.id && i === 0 ? (start.id === "airport" ? "the airport" : start.name) : l.from.name)} · about {l.km} km</small>
                  <button className="tm-x" aria-label={`Remove ${l.to.name}`} onClick={() => toggle(l.to.id)}><Icon n="close" /></button>
                </li>);
            })}
          </ol>
        ) : (
          <div className="tm-empty"><Icon n="route" /><p>Your journey cards appear here, with the approximate driving time to each place.</p></div>
        )}
        <div className="tm-reviews">
          <h4><Icon n="star" />Traveller reviews{v ? `: ${v.name}` : ""}</h4>
          {vr.length ? vr.map((r, i) => (
            <figure key={r.id || i} className="tm-review">
              <div className="stars" aria-label={`${r.rating || 5} out of 5`}>{"★".repeat(r.rating || 5)}</div>
              <blockquote>{r.text}</blockquote>
              <figcaption>{r.name}{r.country ? `, ${r.country}` : ""}{r.route ? <small>{r.route}</small> : null}</figcaption>
            </figure>
          )) : (
            <p className="tm-noreview">No reviews for this vehicle yet. Travelled with us in the {v ? v.name : "vehicle"}?{" "}
              <a href={waLink(`Hello JJ Journeys! I'd like to share a review of my trip in the ${v ? v.name : "vehicle"}: `)} target="_blank" rel="noopener">Share your experience</a></p>
          )}
        </div>
      </div>
    </div>
  );
}
