// Нарисованные портреты вымышленных людей. Код: кожа, причёска, цвет волос, борода, очки, одежда, фон.
const SKIN = ["#f6d3bd", "#eebf9f", "#dba37d", "#b97c56", "#8a5a3c"];
const HAIR = ["#2b211d", "#5a3825", "#8d5a34", "#c8995a", "#9b9a9a", "#a5482c"];
const WEAR = ["#181d3d", "#7c2f3a", "#3f6b5c", "#f2efe9", "#4f6d96", "#b88746"];
const BACK = ["#ecdfc6", "#d9e1ea", "#e5d3c8", "#d5e0d6", "#e2dced"];
const CUTS = [
  { front: "M20 28C17 12 27 8 35 9C46 10 47 20 44 28C43 22 41 19 38 17C32 20 25 18 22 22C21 24 21 26 20 28Z" },
  { front: "M20.4 26C18 6.5 46 6.5 43.6 26C42.5 19 38 16 32 16C26 16 21.500 19 20.400 26Z" },
  { back: "M18 25C15 6 49 6 46 25L49 49C43 53 21 53 15 49Z", front: "M20 30C18 14 29 10 34 12C43 10 47 20 44 30C43 23 39 19 34 16C30 21 23 22 20 30Z" },
  { back: "M17.500 26C15 7 49 7 46.500 26L47 39C43 43 21 43 17 39Z", front: "M20 27C18 7 46 7 44 27C41 20.500 23 20.500 20 27Z" },
  { back: "M32 2.500A6.500 6.500 0 1 1 31.900 2.500ZM19 26C17 9 47 9 45 26Z", front: "M20 27C18 7 46 7 44 27C42 18 37 15.500 32 15.500C27 15.500 22 18 20 27Z" },
  { back: "M17 24C14 7 50 7 47 24C51 28 47 32 50 37C52 43 47 50 42 48L22 48C17 50 12 43 14 37C17 32 13 28 17 24Z", front: "M20 29C17 16 25 9 33 12C42 9 48 19 44 29C43 22 37 20 32 15C29 21 23 21 20 29Z" },
  { front: "" }
];
const FACE_LEN = [SKIN.length, CUTS.length, HAIR.length, 3, 2, WEAR.length, BACK.length];
const randomFace = () => {
  const r = n => Math.floor(Math.random() * n), cut = r(CUTS.length), short = [0, 1, 6].includes(cut);
  return [r(SKIN.length), cut, r(HAIR.length), short ? (cut === 6 ? 1 + r(2) : r(3)) : 0, r(4) ? 0 : 1, r(WEAR.length), r(BACK.length)].join("");
};
function face(code) {
  const [s, h, c, b, g, t, k] = FACE_LEN.map((n, i) => (+String(code)[i] || 0) % n), cut = CUTS[h], hair = HAIR[c];
  return `<rect width="64" height="64" fill="${BACK[k]}"/>${cut.back ? `<path d="${cut.back}" fill="${hair}"/>` : ""}
  <path d="M6 66C7 51 20 47 32 47C44 47 57 51 58 66Z" fill="${WEAR[t]}"/><path d="M25 46L32 56L39 46Z" fill="${t === 3 ? "#d8d2c6" : "#fff"}"/>
  <path d="M26.500 36H37.500V46C37.500 52 26.500 52 26.500 46Z" fill="${SKIN[s]}"/><path d="M26.500 39C30 44 34 44 37.500 39V42C34 46 30 46 26.500 42Z" opacity=".14"/>
  <ellipse cx="20.500" cy="29" rx="2.200" ry="3.200" fill="${SKIN[s]}"/><ellipse cx="43.500" cy="29" rx="2.200" ry="3.200" fill="${SKIN[s]}"/>
  <path d="M20.500 24C20.500 9 43.500 9 43.500 24C43.500 35 38.500 42.500 32 42.500C25.500 42.500 20.500 35 20.500 24Z" fill="${SKIN[s]}"/>
  ${b === 2 ? `<path d="M20.600 28C21 41 27 45 32 45C37 45 43 41 43.400 28C41.500 33 38 33.200 32 33.200C26 33.200 22.500 33 20.600 28Z" fill="${hair}"/>` : b === 1 ? `<path d="M21.200 30C22.500 39 27 43 32 43C37 43 41.500 39 42.800 30C40 35 36 34 32 34C28 34 24 35 21.200 30Z" fill="${hair}" opacity=".38"/>` : ""}
  <path d="M24.500 24.300Q27 22.800 29.300 24M34.700 24Q37 22.800 39.500 24.300" fill="none" stroke="${h === 6 ? "#4b3a30" : hair}" stroke-width="1.300" stroke-linecap="round"/>
  <circle cx="27.200" cy="27.500" r="1.500" fill="#241c1a"/><circle cx="36.800" cy="27.500" r="1.500" fill="#241c1a"/><circle cx="27.700" cy="27" r=".45" fill="#fff"/><circle cx="37.300" cy="27" r=".45" fill="#fff"/>
  <path d="M32 27.500C31.600 30 30.800 31 31.400 31.500Q32 32 33 31.600" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="1" stroke-linecap="round"/>
  <path d="M28 35.300Q32 39.300 36 35.300Q32 36.400 28 35.300Z" fill="#fff" stroke="#a5493f" stroke-width=".9" stroke-linejoin="round"/>
  <circle cx="24.500" cy="32.500" r="2.200" fill="#d9634c" opacity=".16"/><circle cx="39.500" cy="32.500" r="2.200" fill="#d9634c" opacity=".16"/>
  ${cut.front ? `<path d="${cut.front}" fill="${hair}"/>` : ""}
  ${g ? `<g fill="#fff" fill-opacity=".2" stroke="#2a2a2a" stroke-width="1.100"><circle cx="27" cy="27.700" r="4"/><circle cx="37" cy="27.700" r="4"/><path d="M31 27.300H33"/></g>` : ""}`;
}
// Портрет партнёра: знак компании, своя фотография, приглашение без анкеты или рисунок
const isPhoto = v => typeof v === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v);
function portrait(p) {
  const pic = p.org ? "icon-192.png" : isPhoto(p.photo) ? p.photo : "";
  if (pic) return `<rect width="64" height="64" fill="#fff"/><image href="${pic}" width="64" height="64" preserveAspectRatio="xMidYMid slice"/>`;
  if (p.invited) return `<rect width="64" height="64" fill="#fff"/><path d="M17 23H47V43H17ZM17 24L32 35L47 24" fill="none" stroke="#6b6f80" stroke-width="2" stroke-linejoin="round"/>`;
  return face(p.face);
}
const avatar = p => `<svg class="ava" viewBox="0 0 64 64" aria-hidden="true">${portrait(p)}</svg>`;
