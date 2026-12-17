/* Home page. Its text is in public/data/pages/home.json */
import { Link } from "react-router-dom";
import { Rich, useData, usePageText } from "../lib/data.jsx";
import { usePage } from "../components/ui.jsx";
import { Hero, CtaBand, Collage, SplitText, SectionHead, Steps, Activities, Packages, CustomTourBanner, DestinationsFeatured, Features, Reviews, Gallery, ContactCards } from "../components/sections.jsx";
import { BookingForm, useUi } from "../components/Modals.jsx";
import TripMap from "../components/TripMap.jsx";
import { Vehicles } from "../components/vehicles.jsx";
import { Icon, WaIcon } from "../lib/icons.jsx";

export default function HomePage() {
  const t = usePageText("home");
  usePage(t.seo.title, t.seo.description);
  const { book } = useUi();
  const { reviews } = useData();
  return (
    <>
      <Hero d={t.hero} />

      <section className="section" id="intro">
        <div className="container split">
          <Collage d={t.intro} />
          <SplitText d={t.intro}>
            <div className="btn-row">
              <Link className="btn btn-primary" to="/about">More About Us <Icon n="arrow" /></Link>
              <Link className="btn btn-line" to="/vehicles">See Our Vehicles</Link>
            </div>
          </SplitText>
        </div>
      </section>

      <section className="section bg-cream" id="destinations">
        <div className="container">
          <div className="head-row">
            <SectionHead d={t.destinations} left />
            <Link className="btn btn-line reveal" to="/destinations">All Destinations <Icon n="arrow" /></Link>
          </div>
          <DestinationsFeatured ids={t.destinations.show} />
        </div>
      </section>

      <section className="section tm-section" id="plan">
        <div className="container">
          <SectionHead d={t.tripMap} />
          <TripMap />
        </div>
      </section>

      <section className="section pk-section" id="tours">
        <div className="container">
          <SectionHead d={t.tours} />
          <Packages limit={t.tours.count || 4} expandable />
        </div>
      </section>
      <CustomTourBanner d={t.customTour} />

      <section className="section bg-ocean" id="vehicles">
        <div className="container">
          <div className="head-row">
            <SectionHead d={t.vehicles} left />
            <Link className="btn btn-line reveal" to="/vehicles">Vehicle Details <Icon n="arrow" /></Link>
          </div>
          <Vehicles home limit={t.vehicles.count || 3} />
        </div>
      </section>

      <section className="section bg-dark" id="why">
        <div className="container">
          <SectionHead d={t.why} dark />
          <Features />
        </div>
      </section>

      <Steps />
      <Activities />

      <section className="section" id="reviews">
        <div className="container">
          <SectionHead d={t.reviews} />
          <Reviews limit={t.reviews.count || 3} />
          {reviews.length > 0 && <div className="btn-row mt-40" style={{ justifyContent: "center" }}><Link className="btn btn-line" to="/reviews">Read All Reviews <Icon n="arrow" /></Link></div>}
        </div>
      </section>

      <section className="section bg-cream" id="gallery">
        <div className="container">
          <SectionHead d={t.gallery} />
          <Gallery />
        </div>
      </section>

      <CtaBand d={t.cta}>
        <button className="btn btn-wa" onClick={() => book()}><WaIcon />Book Your Journey</button>
        <Link className="btn btn-ghost" to="/tours">Explore Our Tours</Link>
      </CtaBand>

      <section className="section" id="contact">
        <div className="container contact-grid">
          <div className="reveal">
            <span className="eyebrow">{t.contact.eyebrow}</span>
            <h2 style={{ fontSize: "clamp(2rem,4vw,2.8rem)", margin: "14px 0 16px" }}><Rich text={t.contact.title} /></h2>
            <p style={{ marginBottom: "28px" }}><Rich text={t.contact.text} /></p>
            <ContactCards />
          </div>
          <div className="form-card reveal">
            <h3>{t.contact.formTitle}</h3>
            <p>{t.contact.formText}</p>
            <BookingForm id="home-book" />
          </div>
        </div>
      </section>
    </>
  );
}
