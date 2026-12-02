"use client";

import { useRef, useState } from "react";

/** Roving-tabindex tabs (ARIA tabs pattern): arrows/Home/End move and select. */
export function useTabs(count: number, initial = 0) {
  const [selected, setSelected] = useState(initial);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const focus = (i: number) => {
    const next = (i + count) % count;
    setSelected(next);
    refs.current[next]?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") focus(selected + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") focus(selected - 1);
    else if (e.key === "Home") focus(0);
    else if (e.key === "End") focus(count - 1);
    else return;
    e.preventDefault();
  };

  const tabProps = (i: number) => ({
    ref: (el: HTMLButtonElement | null) => {
      refs.current[i] = el;
    },
    role: "tab" as const,
    type: "button" as const,
    "aria-selected": selected === i,
    tabIndex: selected === i ? 0 : -1,
    onClick: () => setSelected(i),
    onKeyDown,
  });

  return { selected, setSelected, tabProps };
}
