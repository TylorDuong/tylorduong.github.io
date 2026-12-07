import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { GameResume } from "./GameResume";
import "@/resume/print.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <GameResume />
  </StrictMode>
);
