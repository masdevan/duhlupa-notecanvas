import { useEffect, useState } from "react";
import type { DeviceScreen } from "../../lib/capture-aspect";

function readScreen(): DeviceScreen | null {
  if (typeof window === "undefined") {
    return null;
  }
  return { width: window.screen.width, height: window.screen.height };
}

function sameScreen(a: DeviceScreen | null, b: DeviceScreen | null): boolean {
  return a?.width === b?.width && a?.height === b?.height;
}

export function useDeviceScreen(): DeviceScreen | null {
  const [screen, setScreen] = useState(readScreen);

  useEffect(() => {
    function update() {
      setScreen((current) => {
        const next = readScreen();
        return sameScreen(current, next) ? current : next;
      });
    }
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  return screen;
}
