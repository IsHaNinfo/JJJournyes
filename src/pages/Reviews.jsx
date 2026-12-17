/* Reviews page. Its text is in public/data/pages/reviews.json;
   the reviews themselves are in public/data/reviews.json (admin page, Reviews tab). */
import { usePageText, useData } from "../lib/data.jsx";
import { usePage } from "../components/ui.jsx";
import { PageHero, SectionHead, Reviews, ReviewSummary, ReviewInvite } from "../components/sections.jsx";

export default function ReviewsPage() {
  const t = usePageText("reviews");
  const { reviews } = useData();
  usePage(t.seo.title, t.seo.description);
  return (
    <>
      <PageHero d={t.hero} />
      <section className="section">
        <div className="container">
          {reviews.length > 0 && <SectionHead d={t.list} />}
          <ReviewSummary />
          <Reviews invite={t.share} sortable pageSize={t.list.perPage || 6} />
        </div>
      </section>
      {reviews.length > 0 && <section className="section bg-cream" id="write">
        <div className="container"><ReviewInvite d={t.share} /></div>
      </section>}
    </>
  );
}
