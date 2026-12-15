import { Link, useParams } from "react-router-dom";
import { useData } from "../lib/data.jsx";
import { Icon, WaIcon } from "../lib/icons.jsx";
import { usePage } from "../components/ui.jsx";
import { VehicleDetail, Vehicles } from "../components/vehicles.jsx";

export default function VehiclePage() {
  const { id } = useParams();
  const { vehicles, waLink } = useData();
  const v = vehicles.find(x => x.id === id);
  usePage(v ? `${v.name}${v.model ? " " + v.model : ""} with Driver | JJ Journeys Sri Lanka` : "Vehicle not found | JJ Journeys",
    v ? `${v.name} hire with driver in Sri Lanka from JJ Journeys. ${v.description} Book on WhatsApp.` : "Vehicle photos, specifications and booking for JJ Journeys private transport in Sri Lanka.");
  return (<>
    <section className="vd-wrap">
      <div className="container">
        <nav className="crumbs dark" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><Link to="/vehicles">Vehicles</Link><span aria-hidden="true">/</span><span aria-current="page">{v ? v.name : "Not found"}</span></nav>
        {v ? <VehicleDetail key={v.id} v={v} /> : (
          <div className="vd-missing"><span className="ic"><Icon n="car" /></span><h1>Vehicle not found</h1>
            <p>This vehicle may have been removed or the link is incorrect.</p>
            <div className="btn-row" style={{ justifyContent: "center" }}><Link className="btn btn-primary" to="/vehicles">See All Vehicles</Link>
              <a className="btn btn-wa" href={waLink("Hello JJ Journeys, which vehicles are available?")} target="_blank" rel="noopener"><WaIcon />Ask on WhatsApp</a></div>
          </div>)}
      </div>
    </section>
    {v && vehicles.length > 1 && (
      <section className="section-sm bg-cream">
        <div className="container">
          <div className="section-head reveal"><span className="eyebrow">More Choices</span><h2>Other Vehicles</h2></div>
          <Vehicles home exclude={v.id} />
        </div>
      </section>)}
  </>);
}
