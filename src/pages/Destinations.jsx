/* Destinations page. Its text is in public/data/pages/destinations.json;
   the places themselves are in public/data/destinations.json. */
import { Link } from "react-router-dom";
import { usePageText } from "../lib/data.jsx";
import { usePage } from "../components/ui.jsx";
import { PageHero, CtaBand, SectionHead, DestinationsFull } from "../components/sections.jsx";
import TripMap from "../components/TripMap.jsx";
import { WaIcon } from "../lib/icons.jsx";
import { useUi } from "../components/Modals.jsx";

export default function DestinationsPage() {
  const t = usePageText("destinations");
  usePage(t.seo.title, t.seo.description);
  const { book } = useUi();
  return (
    <>
      <PageHero d={t.hero} />

      <section className="section tm-section" id="plan">
        <div className="container">
          <SectionHead d={t.tripMap} />
          <TripMap />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <DestinationsFull />
        </div>
      </section>

      <CtaBand d={t.cta}>
        <button className="btn btn-wa" onClick={() => book()}><WaIcon />Book Your Journey</button>
        <Link className="btn btn-ghost" to="/tours">Explore Our Tours</Link>
      </CtaBand>
    </>
  );
}
