import { createRoot } from "react-dom/client";
import "@fontsource-variable/manrope";
import "./styles/variables.css";
import App from "./components/App";
// Clear the previous Supabase session on devices upgrading to local mode.
try {
  for (const suffix of ["", "-code-verifier", "-user"]) {
    localStorage.removeItem("homefitness-auth" + suffix);
  }
} catch {
  // Storage may be disabled.
}

createRoot(document.getElementById("root")!).render(<App />);
