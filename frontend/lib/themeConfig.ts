// Theme constants (plain module so server components can import it).
export type PackId = "lilac" | "mint" | "peach" | "ocean";
export type ModePref = "system" | "light" | "dark";

export const PACKS: { id: PackId; name: string; bg: string; ink: string; accent: string; second: string; darkBg: string; darkCard: string }[] = [
  { id: "lilac", name: "Lilac", bg: "#EDE7FF", ink: "#22163D", accent: "#FF8A3D", second: "#B8F35C", darkBg: "#16102A", darkCard: "#251C42" },
  { id: "mint", name: "Mint Soda", bg: "#D9F5E8", ink: "#0F2E28", accent: "#FF6B5B", second: "#FFD84D", darkBg: "#0C201B", darkCard: "#163229" },
  { id: "peach", name: "Peach Fizz", bg: "#FFE6D8", ink: "#2A1712", accent: "#FF5C8A", second: "#7FE0C2", darkBg: "#25140F", darkCard: "#38211B" },
  { id: "ocean", name: "Ocean Pop", bg: "#D6E8FF", ink: "#0E1B3D", accent: "#FFB020", second: "#7CF2C4", darkBg: "#0A1530", darkCard: "#16244A" },
];

export const THEME_KEY = "safesend:theme";
export const VIBE_KEY = "safesend:vibe";

/** Runs before first paint (inlined in <head>) so there is no flash of the wrong theme. */
export const THEME_BOOT = `(function(){try{var s=JSON.parse(localStorage.getItem("${THEME_KEY}")||"null")||{};var p=["lilac","mint","peach","ocean"].indexOf(s.pack)>-1?s.pack:"lilac";var m=s.mode==="light"||s.mode==="dark"?s.mode:(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");var r=document.documentElement;r.dataset.theme=p;r.dataset.mode=m;}catch(e){}})();`;

