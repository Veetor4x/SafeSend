const wrap = (bg: string, body: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="${bg}"/>${body}</svg>`,
  )}`;
const eyes = `<circle cx="36" cy="44" r="5" fill="#22163d"/><circle cx="60" cy="44" r="5" fill="#22163d"/>`;
const smile = `<path d="M34 58q14 14 28 0" fill="none" stroke="#22163d" stroke-width="4" stroke-linecap="round"/>`;

/** Five fun sticker avatars, self-contained (no network). */
export const STICKER_AVATARS: { name: string; uri: string }[] = [
  { name: "Cat", uri: wrap("#ffd84a", `<path d="M20 36l8-20 14 12zM76 36l-8-20-14 12z" fill="#ff8a3d" stroke="#22163d" stroke-width="3"/><circle cx="48" cy="52" r="30" fill="#ff8a3d" stroke="#22163d" stroke-width="3"/>${eyes}${smile}`) },
  { name: "Bot", uri: wrap("#b8f35c", `<rect x="20" y="26" width="56" height="46" rx="12" fill="#fff" stroke="#22163d" stroke-width="3"/><path d="M48 26V14" stroke="#22163d" stroke-width="4"/><circle cx="48" cy="12" r="5" fill="#ff5d5d" stroke="#22163d" stroke-width="2"/><rect x="30" y="40" width="12" height="10" rx="3" fill="#22163d"/><rect x="54" y="40" width="12" height="10" rx="3" fill="#22163d"/><path d="M36 60h24" stroke="#22163d" stroke-width="4" stroke-linecap="round"/>`) },
  { name: "Blob", uri: wrap("#ede7ff", `<path d="M48 14c20 0 34 14 32 34s-14 34-34 32S14 66 16 46 28 14 48 14z" fill="#b4a0ff" stroke="#22163d" stroke-width="3"/>${eyes}${smile}`) },
  { name: "Sun", uri: wrap("#ff8a3d", `<circle cx="48" cy="48" r="26" fill="#ffd84a" stroke="#22163d" stroke-width="3"/><g stroke="#22163d" stroke-width="4" stroke-linecap="round"><path d="M48 8v10M48 78v10M8 48h10M78 48h10M20 20l7 7M69 69l7 7M76 20l-7 7M27 69l-7 7"/></g>${eyes}${smile}`) },
  { name: "Ghost", uri: wrap("#ffffff", `<path d="M24 80V46C24 28 34 16 48 16s24 12 24 30v34l-8-8-8 8-8-8-8 8-8-8z" fill="#ede7ff" stroke="#22163d" stroke-width="3"/>${eyes}<ellipse cx="48" cy="60" rx="6" ry="8" fill="#22163d"/>`) },
];

/** Friendly default for "Dad" until a photo is set: glasses, beard, warm smile (self-contained SVG). */
export const DAD_AVATAR = wrap(
  "#8fd8ff",
  `<path d="M22 44c0-20 12-30 26-30s26 10 26 30z" fill="#6b4a3e" stroke="#22163d" stroke-width="3"/><circle cx="48" cy="50" r="26" fill="#f5c9a0" stroke="#22163d" stroke-width="3"/><path d="M22 50c0 24 12 34 26 34s26-10 26-34c-6 12-14 14-26 14S28 62 22 50z" fill="#6b4a3e" stroke="#22163d" stroke-width="3"/><path d="M26 22c4-8 12-12 22-12s18 4 22 12c-8-5-14-6-22-6s-14 1-22 6z" fill="#6b4a3e"/><g fill="#fff" stroke="#22163d" stroke-width="3"><rect x="29" y="40" width="16" height="12" rx="5"/><rect x="51" y="40" width="16" height="12" rx="5"/></g><path d="M45 46h6" stroke="#22163d" stroke-width="3"/><circle cx="37" cy="46" r="2.5" fill="#22163d"/><circle cx="59" cy="46" r="2.5" fill="#22163d"/><path d="M38 62q10 8 20 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`,
);
