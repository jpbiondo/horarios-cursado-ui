import { StrictMode, type ReactNode } from "react";
import { ThemeProvider } from "next-themes";
import "./index.css";
import { TooltipProvider } from "./components/ui/tooltip.tsx";
import { Toaster } from "./components/ui/sonner.tsx";
import { Analytics } from "@vercel/analytics/react";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <StrictMode>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        value={{ dark: "dark", light: "light" }}
      >
        <TooltipProvider>
          {children}
          {/* En el teléfono, arriba de la barra inferior de acciones. */}
          <Toaster mobileOffset={{ bottom: 88 }} />
        </TooltipProvider>
      </ThemeProvider>
      <Analytics />
    </StrictMode>
  );
}
