import { createRoot } from "react-dom/client";
import "./index.css";
import Layout from "./Layout";
import ScheduleEstudiante from "./ScheduleEstudiante";

// La app tiene una sola pantalla. Los links viejos (/consultas/...) y cualquier
// otra ruta desconocida vuelven a "/" conservando los query params.
if (location.pathname !== "/") {
  history.replaceState(null, "", "/" + location.search + location.hash);
}

createRoot(document.getElementById("root")!).render(
  <Layout>
    <ScheduleEstudiante />
  </Layout>,
);
