// EDIT ME: the five colours of the whole site. Change them here, save, and refresh. Use six-digit codes such as "#fff8ea".
window.PALETTE = {
  cream: "#fff8ea",  // every background, the menu, the light paint and the outline around the name
  dark: "#100c33",   // the text, the name, and the thin veins in the paint
  purple: "#8380b6", // medium purple: the main paint colour
  lilac: "#c0b9dd",  // light purple: paint, the password box and other accents
  green: "#b5b682"   // paint and accents
};

// EDIT ME: what anyone can see. The case studies themselves live in private/ and are encrypted by tools/lock.mjs.
// cover: 0, 1 or 2 = your ink drawings, or a path such as "images/cover.jpg". inks: [dark, middle, light] recolours it.
window.PROJECTS = [
  { slug: "gemini", title: "Google Gemini x Mastercard", teaser: "Linking a bank account and paying, all inside a chat.",
    cover: 2, inks: [PALETTE.dark, PALETTE.purple, PALETTE.lilac] },
  { slug: "global-open-banking", title: "Global Open Banking Mastercard", teaser: "Four markets brought into one product.",
    cover: 1, inks: [PALETTE.dark, PALETTE.green, PALETTE.cream] }
];

// The Play gallery. w and h are the picture's proportions.
window.GALLERY = [
  { src: 0, title: "Pen & ink & wine & madness", w: 1, h: 1 },
  { src: 1, title: "Pen & ink & wine & madness", w: 1, h: 1 },
  { src: 2, title: "Pen & ink & wine & madness", w: 1, h: 1 }
];
