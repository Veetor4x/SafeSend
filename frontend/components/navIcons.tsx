import type { ReactNode } from "react";

export type Tab = "home" | "people" | "jar" | "shield" | "hood";

/** Stroke icons shared by the phone dock and the desktop sidebar. */
export const ICONS: Record<Tab, ReactNode> = {
  home: <path d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" />,
  people: (<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6" /><circle cx="17.5" cy="9" r="2.8" /><path d="M17 14c3 0 5 1.6 5 5" /></>),
  jar: (<><path d="M8 3h8v3H8z" /><path d="M7 6h10a1 1 0 011 1v11a3 3 0 01-3 3H9a3 3 0 01-3-3V7a1 1 0 011-1z" /><path d="M9 13h6" /></>),
  shield: (<><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>),
  hood: <path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" />,
};
