import { createBrowserRouter, redirect } from "react-router";
import ScheduleEstudiante from "./ScheduleEstudiante";
import Layout from "./Layout";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, Component: ScheduleEstudiante },
      // Consultas ya no existe. Los links viejos (/consultas/...) y cualquier
      // otra ruta desconocida llevan al horario en vez de a una pantalla de error.
      { path: "*", loader: () => redirect("/") },
    ],
  },
]);
