import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
// Logo font, bundled with the site (does not depend on Google Fonts)
import "@fontsource/oswald/latin-500.css";
import "@fontsource/oswald/latin-600.css";
import "@fontsource/oswald/latin-700.css";
import "./styles/style.css";

createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);
