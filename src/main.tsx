import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "@/app/App";
import { initAuth } from "@/features/auth/authStore";
import "@/styles/index.css";
import "@fontsource/inder";
import "@fontsource-variable/inter";

initAuth();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
