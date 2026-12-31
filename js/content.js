// EDIT ME: the five colours of the whole site. Change them here, save, and refresh. Use six-digit codes such as "#fff8ea".
window.PALETTE = {
  cream: "#fff8ea",  // every background, the menu, the light paint and the outline around the name
  dark: "#100c33",   // the text, the name, and the thin veins in the paint
  purple: "#bcbaeb", // medium purple: the main paint colour
  lilac: "#e2dff1",  // light purple: paint, the password box and other accents
  green: "#b5b682"   // paint and accents
};

// EDIT ME: the footer's Email link, and the Formspree form that emails you each "Request access".
window.EMAIL = "anya.ap.pawar@gmail.com";
window.ACCESS_FORM = "https://formspree.io/f/xdezjyyk";

// EDIT ME: what anyone can see. The case studies themselves live in private/ and are encrypted by tools/lock.mjs.
// cover: the picture to show. These two are placeholders: put your own in assets/ and change the name here, such as "assets/gemini.jpg".
// (0, 1 or 2 = your ink drawings, which you can recolour by adding inks: [dark, middle, light])
window.PROJECTS = [
  { slug: "gemini", title: "Google Gemini x Mastercard", teaser: "Linking a bank account and paying, all inside a chat.",
    cover: "assets/cover-gemini.svg" },
  { slug: "global-open-banking", title: "Global Open Banking Mastercard", teaser: "Four markets brought into one product.",
    cover: "assets/cover-global-open-banking.svg" }
];

// The Play gallery. w and h are the picture's proportions. Add wide: true to make a piece twice as wide (this can leave gaps around it).
// For a moving piece, add video: "assets/art/name.mp4"; it loops silently, and src is the still shown while it loads.
// Neighbours with the same set name sit together, stacked in one column under one title.
window.GALLERY = [
  { src: "assets/art/fabric-face.webp", title: "Graphic Collage", alt: "A face pieced together from patterned fabric", w: 1054, h: 1600 },
  { src: "assets/art/patchwork-trio.webp", title: "Upcycled clothing + creative direction", alt: "Three women in patchwork clothing in front of a denim quilt", w: 1280, h: 1600 },
  { src: "assets/art/icky.webp", title: "Logo design", alt: "Icky logo, dripping pink and green letters on blue", w: 1600, h: 1600 },
  { src: "assets/art/clown-quench.webp", video: "assets/art/clown-quench.mp4", title: "Animated illustration", alt: "Animation of a red Clown Quench soda machine full of winding tubes, filling a cup held by a yellow glove", w: 720, h: 986 },
  { src: "assets/art/dark-shawl.webp", title: "Oil painting", alt: "Painted portrait of a woman in a dark shawl", w: 1298, h: 1600 },
  { src: "assets/art/anglerfish.webp", title: "Illustration", alt: "Black and white drawing of an anglerfish with glasses and braces", w: 1080, h: 1080, set: "animals" },
  { src: "assets/art/curlers.webp", title: "Illustration", alt: "Black and white drawing of a wide-eyed animal wearing hair curlers", w: 1080, h: 1080, set: "animals" },
  { src: "assets/art/bird-lashes.webp", title: "Illustration", alt: "Black and white drawing of a bird with long eyelashes", w: 1080, h: 1080, set: "animals" },
  { src: "assets/art/painted-violin.webp", title: "Painting on violin", alt: "A violin painted with musical instruments in blues and greens", w: 600, h: 1600 },
  { src: "assets/art/glitch-orange.webp", title: "Digital collage", alt: "Abstract digital artwork breaking into blue and red fragments on orange", w: 1080, h: 1023 },
  { src: "assets/art/charcoal-portrait.webp", title: "Charcoal drawing", alt: "Charcoal portrait of a woman with short hair looking to the side", w: 1357, h: 1600 },
  { src: "assets/art/personal-logo.webp", title: "Personal logo design", alt: "Anya's logo, a brush-like letter A with a looped crossbar, in cream on dark purple", w: 1600, h: 1600 },
  { src: "assets/art/oakao.webp", title: "Logo design", alt: "Oakao logo, white letters on deep purple", w: 1600, h: 1600 },
  { src: "assets/art/travel-sketchbook.webp", video: "assets/art/travel-sketchbook.mp4", title: "Travel sketchbook", alt: "Pages turning in a sketchbook of colourful drawings from a trip to Mexico", w: 600, h: 444 },
  { src: 0, title: "Digital texture experiment", w: 1, h: 1 },
  { src: "assets/art/ink-saree.webp", title: "Hand painting on saree", alt: "Woman wearing a black and white draped saree", w: 1067, h: 1600 },
  { src: "assets/art/by-the-river.webp", title: "Soft pastel drawing", alt: "Pastel drawing of a woman sitting by a river with a bridge behind her", w: 1600, h: 1229 },
  { src: "assets/art/under-the-bridge.webp", title: "Creative direction", alt: "Person in a loose black outfit and boots standing on rocks beneath a bridge", w: 1600, h: 1066 },
  { src: "assets/art/dragon.webp", title: "Graphic design", alt: "Pale blue dragon on deep red", w: 1384, h: 1384 },
  { src: "assets/art/dress-on-grass.webp", title: "Photography", alt: "Person in a blue and white dress lying on green grass, seen from above", w: 1600, h: 1067 },
  { src: "assets/art/green-drape.webp", title: "Creative direction", alt: "Woman in a sheer green draped top and wide black trousers, seated against a yellow wall", w: 1066, h: 1600 },
  { src: "assets/art/snow-drop.webp", title: "Logo design", alt: "Snow Drop logo with snowy mountains and pine trees", w: 1452, h: 1266 },
  { src: "assets/art/violinist.webp", title: "Charcoal drawing", alt: "Charcoal drawing of hands playing a violin", w: 1600, h: 1092 },
  { src: "assets/art/block-printed-shirt.webp", video: "assets/art/block-printed-shirt.mp4", title: "Block printed shirt", alt: "White shirt block printed with dark red flowers, blowing on a clothesline", w: 1280, h: 720 },
  { src: "assets/art/patchwork-top.webp", title: "Upcycled top", alt: "Woman wearing a patchwork top", w: 1066, h: 1600 },
  { src: "assets/art/ex-libris.webp", title: "Stamp", alt: "Ex Libris Anya bookplate print with a bird", w: 1440, h: 1440 },
  { src: 1, title: "Digital texture experiment", w: 1, h: 1 },
  { src: "assets/art/two-faces.webp", title: "Knife painting portraits", alt: "Two painted portraits side by side in bright colours", w: 1600, h: 995 },
  { src: "assets/art/pastel-figure.webp", title: "Soft pastel drawing", alt: "Pastel drawing of a seated nude figure in lilac and yellow", w: 1080, h: 888 },
  { src: "assets/art/the-betrothed.webp", title: "Logo design", alt: "The Betrothed logo in white script on black", w: 1600, h: 1600 },
  { src: "assets/art/red-dress.webp", title: "Creative direction", alt: "Woman in a long red dress in front of a green window on a bright blue wall", w: 1067, h: 1600 },
  { src: "assets/art/letter-w.webp", title: "Typography exploration", alt: "Wall of black and white photographs and letter Ws", w: 900, h: 1600 },
  { src: "assets/art/red-drape.webp", title: "Creative direction and photography", alt: "Woman in a sheer red draped top in warm sunlight", w: 1067, h: 1600 },
  { src: "assets/art/glitch-pink.webp", title: "Digital collage", alt: "Abstract digital artwork breaking into green and purple fragments on pink", w: 1080, h: 1023 },
  { src: "assets/art/woman-drinking.webp", title: "Charcoal drawing", alt: "Charcoal drawing of a woman drinking from a bottle at a table of food", w: 1080, h: 1350 },
  { src: "assets/art/red-bow.webp", title: "Creative direction", alt: "Woman in a red dress tied with a large bow, seen from behind, holding a braid wrapped in fabric", w: 1600, h: 1600 },
  { src: "assets/art/sight-site.webp", video: "assets/art/sight-site.mp4", title: "Logo animation", alt: "The words Sight x Site sweeping in and out in white on black", w: 720, h: 720 },
  { src: "assets/art/dali.webp", title: "Logo design", alt: "Dali haircuts and shaves logo with a curled moustache", w: 1600, h: 1067 },
  { src: "assets/art/green-veil.webp", title: "Creative direction", alt: "Person with curly hair and purple and glitter makeup looking out from behind green fabric", w: 1600, h: 1066 },
  { src: 2, title: "Digital texture experiment", w: 1, h: 1 },
  { src: "assets/art/couple-and-flame.webp", title: "Graphic illustration", alt: "Illustration of a couple in greys with an orange flame between them", w: 1400, h: 1048 },
  { src: "assets/art/swirling-faces.webp", title: "Acrylic painting", alt: "Abstract painting of swirling shapes in blues, browns and creams", w: 1600, h: 787 },
  { src: "assets/art/dlc.webp", title: "Logo design", alt: "DLC logo in white geometric letters on black", w: 1597, h: 1600 },
  { src: "assets/art/seated-line-figure.webp", title: "Continuous contour line drawing", alt: "White line drawing on black of a seated figure from behind", w: 1080, h: 1080 },
  { src: "assets/art/cumulus.webp", title: "Logo design", alt: "Cumulus logo with a blue cloud, shown with its construction lines", w: 1047, h: 698 },
  { src: "assets/art/seated-figure-cutout.webp", title: "Oil painting still life sketch", alt: "Painting of a figure seated in a wooden chair, in reds, blues and yellows", w: 1080, h: 1080 }
];
