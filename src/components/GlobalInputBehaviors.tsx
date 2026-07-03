"use client";

import { useEffect } from "react";

export default function GlobalInputBehaviors() {
  useEffect(() => {
    // Disable Up/Down arrows from changing number inputs
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement && 
        e.target.type === "number" && 
        (e.key === "ArrowUp" || e.key === "ArrowDown")
      ) {
        e.preventDefault();
      }
    };

    // Disable mouse wheel from accidentally changing number inputs when focused
    const handleWheel = (e: WheelEvent) => {
      if (
        document.activeElement instanceof HTMLInputElement && 
        document.activeElement.type === "number" &&
        e.target === document.activeElement
      ) {
        document.activeElement.blur();
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    window.addEventListener("wheel", handleWheel, { passive: false, capture: true });

    return () => {
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
      window.removeEventListener("wheel", handleWheel, { capture: true });
    };
  }, []);

  return null;
}
