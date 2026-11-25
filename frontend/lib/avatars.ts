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

/** Friendly default for "Dad" until a photo is set: dicebear avataaars, short grey hair, light beard, round glasses, smile. */
export const DAD_AVATAR =
  "https://api.dicebear.com/9.x/avataaars/svg?seed=Dad&top=shortFlat&hairColor=9e9e9e&facialHair=beardLight&facialHairColor=9e9e9e&facialHairProbability=100&accessories=round&accessoriesProbability=100&mouth=smile&eyes=happy&backgroundColor=b6e3f4";
