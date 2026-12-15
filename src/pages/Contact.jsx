/* Contact page. Its text is in public/data/pages/contact.json;
   phone, WhatsApp and location are in public/data/site.json. */
import { Rich, usePageText } from "../lib/data.jsx";
import { usePage } from "../components/ui.jsx";
import { PageHero, MapEmbed, ContactCards } from "../components/sections.jsx";
import { BookingForm, EnquiryForm } from "../components/Modals.jsx";

export default function ContactPage() {
  const t = usePageText("contact");
  usePage(t.seo.title, t.seo.description);
  return (
    <>
      <PageHero d={t.hero} />

      <section className="section">
        <div className="container contact-grid">
          <div className="reveal">
            <span className="eyebrow">{t.contact.eyebrow}</span>
            <h2 style={{ fontSize: "clamp(2rem,4vw,2.6rem)", margin: "14px 0 16px" }}><Rich text={t.contact.title} /></h2>
            <p style={{ marginBottom: "28px" }}><Rich text={t.contact.text} /></p>
            <ContactCards />
          </div>
          <div className="form-card reveal" id="book">
            <h3>{t.contact.formTitle}</h3>
            <p>{t.contact.formText}</p>
            <BookingForm id="contact-book" />
          </div>
        </div>
      </section>

      <section className="section bg-cream">
        <div className="container contact-grid">
          <div className="form-card reveal">
            <h3>{t.enquiry.formTitle}</h3>
            <p>{t.enquiry.formText}</p>
            <EnquiryForm />
          </div>
          <div className="reveal">
            <span className="eyebrow">{t.location.eyebrow}</span>
            <h2 style={{ fontSize: "clamp(1.8rem,3.4vw,2.3rem)", margin: "14px 0 14px" }}><Rich text={t.location.title} /></h2>
            <p style={{ marginBottom: "22px" }}><Rich text={t.location.text} /></p>
            <MapEmbed />
          </div>
        </div>
      </section>
    </>
  );
}
