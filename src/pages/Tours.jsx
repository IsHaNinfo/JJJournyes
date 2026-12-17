/* Tour Packages page. Its text is in public/data/pages/tours.json;
   the packages themselves are in public/data/tours.json. */
import { Link } from "react-router-dom";
import { usePageText } from "../lib/data.jsx";
import { usePage } from "../components/ui.jsx";
import { PageHero, CtaBand, SectionHead, Steps, Activities, Packages } from "../components/sections.jsx";
import { WaIcon } from "../lib/icons.jsx";
import { useUi } from "../components/Modals.jsx";

export default function ToursPage() {
  const t = usePageText("tours");
  usePage(t.seo.title, t.seo.description);
  const { book } = useUi();
  return (
    <>
      <PageHero d={t.hero} />

      <section className="section">
        <div className="container">
          <SectionHead d={t.list} />
          <Packages filter limit={t.list.count || 8} expandable />
        </div>
      </section>

      <Steps />
      <Activities />

      <CtaBand d={t.cta}>
        <button className="btn btn-wa" onClick={() => book()}><WaIcon />Book Your Journey</button>
        <Link className="btn btn-ghost" to="/contact">Contact Us</Link>
      </CtaBand>
    </>
  );
}
