"use client";

import { createContext, useCallback, useContext, useState } from "react";

type T = { id: number; text: string; kind: "danger" | "ok" };
const Ctx = createContext<(text: string, kind?: T["kind"]) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const push = useCallback((text: string, kind: T["kind"] = "ok") => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, text, kind }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 6000);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={`pop pointer-events-auto w-full max-w-md rounded-[22px] border-[3px] border-ink px-4 py-3 text-base font-extrabold shadow-[4px_4px_0_var(--ink)] ${
              t.kind === "danger" ? "bg-danger text-ink" : "bg-lime text-ink"
            }`}
          >
            {t.kind === "danger" ? "🛑 " : "✨ "}
            {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
