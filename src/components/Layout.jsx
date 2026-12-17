import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useMatch } from "react-router-dom";
import { asset, useData, usePageText } from "../lib/data.jsx";
import { FbIcon, Icon, IgIcon, WaIcon } from "../lib/icons.jsx";
import { useUi } from "./Modals.jsx";
import { useRevealObserver } from "./ui.jsx";

export const NAV = [
  ["/", "Home"], ["/about", "About Us"], ["/vehicles", "Vehicles"],
  ["/tours", "Tour Packages"], ["/destinations", "Destinations"], ["/reviews", "Reviews"], ["/contact", "Contact Us"],
];

function Logo() {
  const { S } = useData();
  return (<>
    <img className="brand-icon on-dark" src={asset("images/logo-icon-light.png")} alt="" width="688" height="485" />
    <img className="brand-icon on-light" src={asset("images/logo-icon.png")} alt="" width="688" height="485" />
    <span className="brand-text"><b>JJ JOURNEYS</b><small>{S.tagline || "Let the Journey Begin . . ."}</small></span>
  </>);
}

/* Scroll to the top on a new page, or to #section when the address has one */
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const t = setTimeout(() => { const el = document.getElementById(decodeURIComponent(hash.slice(1))); if (el) el.scrollIntoView(); }, 150);
      return () => clearTimeout(t);
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function Layout() {
  const { S, waLink, tel, phoneText, preview } = useData();
  const { book } = useUi();
  const foot = usePageText("home").common.footer || {};
  const [scrolled, setScrolled] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const solidAlways = !!useMatch("/vehicles/:id");
  const closeBtn = useRef(null);
  const { pathname } = useLocation();
  useRevealObserver();

  useEffect(() => {
    const on = () => setScrolled(scrollY > 40);
    on(); addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const on = () => setShowTop(scrollY > 700);
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  useEffect(() => { setDrawer(false); }, [pathname]);
  useEffect(() => {
    document.body.style.overflow = drawer ? "hidden" : "";
    if (drawer && closeBtn.current) closeBtn.current.focus();
    const k = e => { if (e.key === "Escape") setDrawer(false); };
    if (drawer) addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [drawer]);

  const bookAndClose = () => { setDrawer(false); book(); };

  return (<>
    <a className="skip" href="#main">Skip to content</a>
    {preview && <div className="preview-bar"><Icon n="info" />Preview of unpublished changes. <Link to="/admin">Back to admin</Link></div>}
    <ScrollManager />
    <header className={`site-header${solidAlways || scrolled ? " solid" : ""}`}>
      <div className="container bar">
        <Link to="/" className="logo" aria-label={`${S.name} home`}><Logo /></Link>
        <nav className="nav" aria-label="Main">
          {NAV.map(([to, t]) => <NavLink key={to} to={to} end={to === "/"}>{t}</NavLink>)}
        </nav>
        <div className="header-cta">
          <a className="header-phone" href={tel} aria-label={`Call ${phoneText}`}><Icon n="phone" /><span><small>Call or WhatsApp</small>{phoneText}</span></a>
          <button className="btn btn-gold btn-sm" onClick={() => book()}><WaIcon />Book Now</button>
          <button className="menu-btn" aria-label="Open menu" aria-expanded={drawer} aria-controls="drawer" onClick={() => setDrawer(true)}><Icon n="menu" /></button>
        </div>
      </div>
    </header>

    <div className={`drawer${drawer ? " open" : ""}`} id="drawer" aria-hidden={!drawer}>
      <div className="drawer-bg" onClick={() => setDrawer(false)} />
      <div className="drawer-panel" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="drawer-top">
          <Link to="/" className="logo"><Logo /></Link>
          <button className="drawer-close" aria-label="Close menu" ref={closeBtn} onClick={() => setDrawer(false)}><Icon n="close" /></button>
        </div>
        <nav aria-label="Mobile">{NAV.map(([to, t]) => <NavLink key={to} to={to} end={to === "/"}>{t}<Icon n="arrow" /></NavLink>)}</nav>
        <button className="btn btn-wa btn-block" onClick={bookAndClose}><WaIcon />Book on WhatsApp</button>
        <div className="drawer-contact">Call or WhatsApp us any time<br /><a href={tel}>{phoneText}</a></div>
      </div>
    </div>

    <main id="main"><Outlet /></main>

    <footer className="site-footer">
      <div className="container foot-grid">
        <div>
          <Link to="/" className="foot-logo" aria-label={`${S.name} home`}><img src={asset("images/logo-light.png")} alt={`${S.name} - ${S.tagline || ""}`} width="688" height="678" loading="lazy" /></Link>
          <p className="slogan">{S.slogan}</p>
          {foot.about && <p>{foot.about}</p>}
          <div className="socials">
            <a href={waLink()} target="_blank" rel="noopener" aria-label="WhatsApp"><WaIcon /></a>
            <a href={S.facebook} target="_blank" rel="noopener" aria-label="Facebook"><FbIcon /></a>
            {S.instagram && <a href={S.instagram} target="_blank" rel="noopener" aria-label="Instagram"><IgIcon /></a>}
          </div>
        </div>
        <div><h4>Quick Links</h4><ul>{NAV.map(([to, t]) => <li key={to}><Link to={to}>{t}</Link></li>)}</ul></div>
        <div><h4>Our Services</h4><ul>
          {(foot.services || []).map(x => <li key={x}><Link to={/vehicle/i.test(x) ? "/vehicles" : "/tours"}>{x}</Link></li>)}</ul></div>
        <div className="foot-dest"><h4>Popular Destinations</h4><ul>
          {(foot.destinations || []).map(d => <li key={d}><Link to="/destinations">{d}</Link></li>)}</ul></div>
        <div><h4>Contact</h4><ul className="foot-contact">
          <li><Icon n="phone" /><a href={tel}>{phoneText}</a></li>
          <li><WaIcon /><a href={waLink()} target="_blank" rel="noopener" aria-label={`WhatsApp ${S.whatsappDisplay}`}>{S.whatsappDisplay}</a></li>
          <li><FbIcon /><a href={S.facebook} target="_blank" rel="noopener">Facebook page</a></li>
          {S.instagram && <li><IgIcon /><a href={S.instagram} target="_blank" rel="noopener">Instagram</a></li>}
          <li><Icon n="pin" /><span>{S.serviceArea}</span></li>
        </ul>
          <button className="btn btn-wa btn-sm" style={{ marginTop: 12 }} onClick={() => book()}><WaIcon />Book Your Journey</button></div>
      </div>
      <div className="container foot-bottom">
        <span>&copy; {new Date().getFullYear()} {S.name}. All rights reserved.</span>
        <span><Link to="/credits">Photo credits</Link></span>
      </div>
    </footer>

    <a className="wa-float" href={waLink("Hello JJ Journeys! I'd like to ask about a trip.")} target="_blank" rel="noopener" aria-label="Chat with JJ Journeys on WhatsApp"><WaIcon /><span>Chat on WhatsApp</span></a>
    <button className={`to-top${showTop ? " show" : ""}`} aria-label="Back to top" onClick={() => scrollTo({ top: 0, behavior: "smooth" })}><Icon n="up" /></button>
  </>);
}
