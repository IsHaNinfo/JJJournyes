/* Vehicles page. Its text is in public/data/pages/vehicles.json;
   the vehicles themselves are in public/data/vehicles.json (admin page). */
import { Link } from "react-router-dom";
import { Rich, useData, usePageText } from "../lib/data.jsx";
import { usePage } from "../components/ui.jsx";
import { PageHero, CtaBand, Collage, SplitText, SectionHead } from "../components/sections.jsx";
import { Vehicles } from "../components/vehicles.jsx";
import { WaIcon } from "../lib/icons.jsx";
import { useUi } from "../components/Modals.jsx";

export default function VehiclesPage() {
  const t = usePageText("vehicles");
  usePage(t.seo.title, t.seo.description);
  const { book } = useUi();
  const { waLink, quickMsg } = useData();
  return (
    <>
      <PageHero d={t.hero} />

      <section className="section">
        <div className="container">
          <SectionHead d={t.list} />
          <Vehicles />
          {t.list.note && <p className="center" style={{ marginTop: "34px", fontSize: ".92rem", color: "var(--muted)" }}><Rich text={t.list.note} /></p>}
        </div>
      </section>

      <section className="section bg-cream">
        <div className="container split">
          <SplitText d={t.help}>
            <a className="btn btn-wa" href={waLink(quickMsg("help choosing a vehicle"))} target="_blank" rel="noopener"><WaIcon />{t.help.button || "Ask Us on WhatsApp"}</a>
          </SplitText>
          <Collage d={t.help} />
        </div>
      </section>

      <CtaBand d={t.cta}>
        <button className="btn btn-wa" onClick={() => book()}><WaIcon />Book Your Journey</button>
        <Link className="btn btn-ghost" to="/tours">Explore Our Tours</Link>
      </CtaBand>
    </>
  );
}
