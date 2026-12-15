import { Link } from "react-router-dom";
import { useData } from "../lib/data.jsx";
import { Icon, WaIcon } from "../lib/icons.jsx";
import { usePage } from "../components/ui.jsx";

export default function NotFound() {
  const { waLink } = useData();
  usePage("Page not found | JJ Journeys");
  return (
    <section className="vd-wrap"><div className="container">
      <div className="vd-missing"><span className="ic"><Icon n="compass" /></span><h1>Page not found</h1>
        <p>The page you are looking for doesn't exist or has moved.</p>
        <div className="btn-row" style={{ justifyContent: "center" }}><Link className="btn btn-primary" to="/">Go to Home</Link>
          <a className="btn btn-wa" href={waLink("Hello JJ Journeys!")} target="_blank" rel="noopener"><WaIcon />Ask on WhatsApp</a></div>
      </div>
    </div></section>
  );
}
