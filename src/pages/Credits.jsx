/* Photo Credits page. Its text is in public/data/pages/credits.json;
   the list is made automatically from public/data/photos.json. */
import { usePageText } from "../lib/data.jsx";
import { usePage } from "../components/ui.jsx";
import { PageHero, Credits } from "../components/sections.jsx";

export default function CreditsPage() {
  const t = usePageText("credits");
  usePage(t.seo.title, t.seo.description);
  return (
    <>
      <PageHero d={t.hero} />
      <section className="section">
        <div className="container">
          <Credits />
        </div>
      </section>
    </>
  );
}
