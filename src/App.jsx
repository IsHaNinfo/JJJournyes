import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { DataProvider, useLoad } from "./lib/data.jsx";
import { UiProvider } from "./components/Modals.jsx";
import Layout from "./components/Layout.jsx";
import Home from "./pages/Home.jsx";
import About from "./pages/About.jsx";
import Vehicles from "./pages/Vehicles.jsx";
import VehiclePage from "./pages/VehiclePage.jsx";
import Tours from "./pages/Tours.jsx";
import Destinations from "./pages/Destinations.jsx";
import Contact from "./pages/Contact.jsx";
import ReviewsPage from "./pages/Reviews.jsx";
import Credits from "./pages/Credits.jsx";
import NotFound from "./pages/NotFound.jsx";

// The admin page is loaded only when someone opens /admin
const Admin = lazy(() => import("./admin/Admin.jsx"));

function Site() {
  const load = useLoad();
  // Hide the loading screen from index.html once content is ready
  useEffect(() => { if (load.status !== "loading") document.querySelector(".preloader")?.classList.add("done"); }, [load.status]);
  if (load.status === "loading") return null;
  if (load.status === "error") return (
    <div className="load-error" role="alert">
      <h1>Sorry, the website could not load.</h1>
      <p>Please check your connection and try again, or contact us on WhatsApp.</p>
      <p><button className="btn btn-primary" onClick={() => location.reload()}>Try Again</button>{" "}
        <a className="btn btn-wa" href="https://wa.me/94719501146" target="_blank" rel="noopener">WhatsApp +94 719501146</a></p>
    </div>
  );
  return (
    <UiProvider>
      <Routes>
        <Route path="/admin" element={<Suspense fallback={null}><Admin /></Suspense>} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="about" element={<About />} />
          <Route path="vehicles" element={<Vehicles />} />
          <Route path="vehicles/:id" element={<VehiclePage />} />
          <Route path="tours" element={<Tours />} />
          <Route path="destinations" element={<Destinations />} />
          <Route path="reviews" element={<ReviewsPage />} />
          <Route path="contact" element={<Contact />} />
          <Route path="credits" element={<Credits />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </UiProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <DataProvider><Site /></DataProvider>
    </BrowserRouter>
  );
}
