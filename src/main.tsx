import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { registerSW } from "virtual:pwa-register";

// Registers the Service Worker so the app becomes installable in supported browsers.
registerSW({
  immediate: true,
});

createRoot(document.getElementById("root")!).render(<App />);

