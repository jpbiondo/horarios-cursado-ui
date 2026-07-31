import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Button } from "./button";

export function ThemeToggle() {
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <Button
        variant="ghost"
        size="icon"
        shape="circle"
        aria-label="Cambiar tema"
        disabled
      >
        <Sun className="size-4" />
      </Button>
    );
  }

  const isDark = resolvedTheme === "dark";

  return (
    <Button
      variant="ghost"
      size="icon"
      shape="circle"
      aria-label={isDark ? "Usar tema claro" : "Usar tema oscuro"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      // Los dos íconos se apilan y rotan al cruzarse, en vez de saltar.
      className="relative overflow-hidden"
    >
      <Sun
        className={`size-4 transition-all duration-300 motion-reduce:transition-none ${
          isDark ? "rotate-0 scale-100" : "absolute rotate-90 scale-0"
        }`}
      />
      <Moon
        className={`size-4 transition-all duration-300 motion-reduce:transition-none ${
          isDark ? "absolute -rotate-90 scale-0" : "rotate-0 scale-100"
        }`}
      />
    </Button>
  );
}
