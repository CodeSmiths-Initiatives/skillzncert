"use client";

import { useEffect, useState } from "react";
import { adminSemestersDueCountAction } from "@/actions/admin/semester.actions";

/**
 * Live count next to a sidebar item (flag-only features). Refreshes when the page changes and
 * when a page signals a change (window event "snc:semesters-changed").
 */
export function NavCount({ kind, pathname }: { kind: "semestersDue"; pathname: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    const load = () => void adminSemestersDueCountAction().then((x) => live && setN(x));
    load();
    window.addEventListener("snc:semesters-changed", load);
    return () => {
      live = false;
      window.removeEventListener("snc:semesters-changed", load);
    };
  }, [kind, pathname]);
  if (!n) return null;
  return (
    <span className="ml-auto rounded-full bg-accent-red-soft px-2 py-0.5 text-[11px] font-bold text-accent-red">
      {n}
      <span className="sr-only"> students due for promotion</span>
    </span>
  );
}
