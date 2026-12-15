import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base: change to "/subfolder/" if the site is hosted in a subfolder
export default defineConfig({
  plugins: [react()],
  base: "/",
  server: { port: 5530 },
  preview: { port: 5531 },
});
