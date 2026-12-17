/* About Us page. Its text is in public/data/pages/about.json */
import { Link } from "react-router-dom";
import { usePageText } from "../lib/data.jsx";
import { usePage } from "../components/ui.jsx";
import { PageHero, CtaBand, Collage, SplitText, SectionHead, FeatureList, Steps, Activities } from "../components/sections.jsx";
import { WaIcon } from "../lib/icons.jsx";
import { useUi } from "../components/Modals.jsx";

export default function AboutPage() {
  const t = usePageText("about");
  usePage(t.seo.title, t.seo.description);
  const { book } = useUi();
  return (
    <>
      <PageHero d={t.hero} />

      <section className="section">
        <div className="container split">
          <Collage d={t.intro} />
          <SplitText d={t.intro}>
            <div className="btn-row" style={{ marginTop: "30px" }}>
              <button className="btn btn-wa" onClick={() => book()}><WaIcon />Book Your Journey</button>
              <Link className="btn btn-line" to="/contact">Contact Us</Link>
            </div>
          </SplitText>
        </div>
      </section>

      <section className="section bg-cream">
        <div className="container">
          <SectionHead d={t.promise} />
          <FeatureList items={t.promise.items} />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHead d={t.travellers} />
          <FeatureList items={t.travellers.items} />
        </div>
      </section>

      <Steps />
      <Activities />

      <CtaBand d={t.cta}>
        <button className="btn btn-wa" onClick={() => book()}><WaIcon />Book Your Journey</button>
        <Link className="btn btn-ghost" to="/tours">Explore Our Tours</Link>
      </CtaBand>
    </>
  );
}
