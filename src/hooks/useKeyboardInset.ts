import { useEffect, useState } from "react";

/**
 * Cuánto tapa el teclado en pantalla, y el alto que queda visible. Sale de
 * `visualViewport`: con el teclado abierto, iOS Safari y Chrome Android
 * achican el viewport visual pero no el de layout, así que un elemento
 * `fixed bottom-0` queda debajo del teclado si no se lo corre.
 */
export function useKeyboardInset(enabled: boolean) {
  const [state, setState] = useState<{ inset: number; height: number | null }>(
    { inset: 0, height: null },
  );

  useEffect(() => {
    const vv = window.visualViewport;
    if (!enabled || !vv) return;
    const update = () =>
      setState({
        inset: Math.max(0, window.innerHeight - vv.height - vv.offsetTop),
        height: vv.height,
      });
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, [enabled]);

  return enabled ? state : { inset: 0, height: null };
}
