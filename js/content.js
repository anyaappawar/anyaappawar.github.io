// EDIT ME: the five colours of the whole site. Change them here, save, and refresh. Use six-digit codes such as "#fff8ea".
window.PALETTE = {
  cream: "#fff8ea",  // every background, the menu, the light paint and the outline around the name
  dark: "#100c33",   // the text, the name, and the thin veins in the paint
  purple: "#bcbaeb", // medium purple: the main paint colour
  lilac: "#e2dff1",  // light purple: paint, the password box and other accents
  green: "#b5b682"   // paint and accents
};

// EDIT ME: what anyone can see. The case studies themselves live in private/ and are encrypted by tools/lock.mjs.
// cover: the picture to show. These two are placeholders: put your own in assets/ and change the name here, such as "assets/gemini.jpg".
// (0, 1 or 2 = your ink drawings, which you can recolour by adding inks: [dark, middle, light])
window.PROJECTS = [
  { slug: "gemini", title: "Google Gemini x Mastercard", teaser: "Linking a bank account and paying, all inside a chat.",
    cover: "assets/cover-gemini.svg" },
  { slug: "global-open-banking", title: "Global Open Banking Mastercard", teaser: "Four markets brought into one product.",
    cover: "assets/cover-global-open-banking.svg" }
];

// The Play gallery. w and h are the picture's proportions.
window.GALLERY = [
  { src: 0, title: "Pen & ink & wine & madness", w: 1, h: 1 },
  { src: 1, title: "Pen & ink & wine & madness", w: 1, h: 1 },
  { src: 2, title: "Pen & ink & wine & madness", w: 1, h: 1 }
];
