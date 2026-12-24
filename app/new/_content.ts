/**
 * Words and links for the redesign (/new).
 * Copy marked "client copy" is the restaurant's own wording from the current site or its
 * December 2026 menus, used as written. Dish and cocktail descriptions come from the menu PDFs;
 * prices are left to the PDFs so they cannot go out of date here.
 */
const UP = "/wp-content/uploads/2026";

export const site = {
  name: "Cielo Supper Club",
  phone: "(571) 728-2444",
  phoneHref: "tel:+15717282444",
  street: "1137 N Highland St",
  city: "Arlington, VA 22201",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Cielo+Supper+Club+1137+N+Highland+St+Arlington+VA+22201",
  mapEmbed:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3105.6038223198993!2d-77.09737712378524!3d38.88730514729915!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x89b7b7b880a9a1ad%3A0xfb991600aa3a38dd!2sCielo%20Supper%20Club!5e0!3m2!1sen!2s!4v1781801753534!5m2!1sen!2s",
  reserveUrl: "https://www.opentable.com/r/cielo-reservations-arlington?restref=1506901&lang=en-US&ot_source=Restaurant%20website",
  instagram: "https://www.instagram.com/cielosupperclub/",
  eventsEmail: "events@cieloarlington.com",
  tripleseat: "https://cielosupperclub.tripleseat.com/dynamic_party_request/3986",
  reviewsApp: "d0d1b5b4-0ed1-4fa9-8fd8-d7022cf92510",
};

export const nav = [
  { label: "Menus", href: "/new/menu/" },
  { label: "About", href: "/new/about-us/" },
  { label: "Private Events", href: "/new/events/" },
  { label: "Gallery", href: "/new/gallery/" },
  { label: "Contact", href: "/new/contact-us/" },
];

export const menus = [
  {
    key: "dinner",
    name: "Dinner",
    line: "A passage through Heaven & Hell",
    img: "m-dinner",
    alt: "Ceviche in a black bowl, seen from above",
    pdf: `${UP}/08/Cielo-Food-Menu-UPDATED.pdf`,
    points: ["The Threshold: appetizers", "Ensalada", "The Passage: entrées", "Dry-Aged Selection", "Signature and à la carte sides"],
  },
  {
    key: "cocktails",
    name: "Cocktails & Beverages",
    line: "Cielo, Purgatory, Infierno, Inocente",
    img: "m-cocktails",
    alt: "Bartender garnishing a martini with olives",
    pdf: `${UP}/06/Cielo%20Cocktail%20Menu.pdf`,
    points: ["Signature cocktails in four chapters", "Wine by the glass and bottle", "Bubbles bottle service", "Spirits: tequila, mezcal, whiskey and more", "Beer and non-alcoholic"],
  },
  {
    key: "brunch",
    name: "Brunch",
    line: "Late mornings, done properly",
    img: "m-brunch",
    alt: "Brunch plates with a poached egg and a mimosa",
    pdf: `${UP}/08/Cielo-Brunch-Menu.pdf`,
    points: ["To start: Cielo Bread Basket, Duck Hash", "Mains: Short Rib Benedict, Sweet Potato Chicken & Waffle", "Sweets", "Mimosas: Heaven, Purgatory or Hell", "Brunch cocktails"],
  },
  {
    key: "dessert",
    name: "Dessert",
    line: "Final Indulgence",
    img: "m-dessert",
    alt: "Sauce spooned over a plated dessert at the table",
    pdf: `${UP}/08/Cielo-Dessert-Menu.pdf`,
    points: ["Corn Flan", "Toffee Pudding", "Passion Fruit Crème Brûlée", "Chocolate Ganache", "Homemade Apple Pie", "Coffee & tea"],
  },
  {
    key: "happy-hour",
    name: "Happy Hour & Late Night",
    line: "Before dinner, and long after",
    img: "m-happy",
    alt: "Espresso martini being garnished with coffee beans",
    pdf: `${UP}/08/Cielo-Happy-Hour-Late-Night-Menu.pdf`,
    points: ["Happy hour food and drinks", "The late night menu", "See the menu for the current selection"],
  },
];

/** The four chapters of the cocktail menu. Descriptions are the menu's own words. */
export const chapters = [
  {
    name: "Cielo",
    mood: "Heaven",
    text: "Clean and radiant, where delicate sweetness and refreshing botanicals drift together in harmony.",
    img: "ch-cielo",
    alt: "Martini with olives beside a sidecar on ice",
    drinks: [
      ["Etherium", "Tito's Handcrafted Vodka, fresh lemon & lime, agave nectar, blue espuma"],
      ["Arcadian Rhythm", "Tequila reposado, fresh lemon & lime, cucumber juice, cayenne pepper, agave nectar, Tajín"],
      ["En Vuelo", "Conniption Butterfly Pea Gin, fresh lemon & lime, agave nectar, Champagne"],
      ["Ascension", "Banhez mezcal, pressed honeydew, fresh lemon & lime, agave nectar, black volcanic salt"],
    ],
  },
  {
    name: "Purgatory",
    mood: "In between",
    text: "A tension of sweetness, bitterness, and spice, suspended between light and darkness.",
    img: "ch-purgatory",
    alt: "Martini on a marble table in front of a floral print",
    drinks: [
      ["Intrusive Thoughts", "Bacardi rum, blueberry syrup, Oloroso sherry, fresh lime, ginger juice, agave nectar, mint"],
      ["Betwixt & Between", "Empress Elderflower Rose Gin, fresh lemon, fresh herbs, premium tonic"],
      ["Internal Conflict", "Banhez mezcal & Tito's Handcrafted Vodka, vermouth & olive brine, peri-peri pepper stuffed olives"],
    ],
  },
  {
    name: "Infierno",
    mood: "Hell",
    text: "A fierce collision of heat, bitterness, and dark fruit, forged in fire.",
    img: "ch-infierno",
    alt: "Red cocktail poured into a flute",
    drinks: [
      ["Cielo Sangria", "Argentinian Malbec, Hennessy VS Cognac, mixed juice blend, agave nectar, fall fruits & spices"],
      ["Den of Iniquity", "Tito's vodka, fall spiced apple syrup, Averna amaro, fresh lemon, aromatic bitters"],
      ["Carajillo", "Licor 43, cold brew, coffee liqueur, cinnamon, nutmeg & cayenne"],
      ["Latin Fashioned", "Reposado tequila, Banhez mezcal, agave nectar, Xocolatl mole bitters"],
    ],
  },
  {
    name: "Inocente",
    mood: "Non-alcoholic",
    text: "Pure, uplifting, and beautifully balanced, crafted to deliver depth, brightness, and refreshment without compromise.",
    img: "ch-inocente",
    alt: "Pink cocktail garnished with edible flowers",
    drinks: [
      ["Cloud of Happiness", "Seedlip Garden 108 (N/A), lemon & lime, agave, blue espuma"],
      ["Blessed Spirit", "Seedlip Notas de Agave (N/A), cucumber juice, lemon & lime, agave nectar, Tajín"],
    ],
  },
];

/** Dishes from the December 2026 dinner menu, described in the menu's words. */
export const dishes = [
  { name: "Tableside Tomahawk", tag: "Dry-Aged Selection", text: "32 oz, 60 days dry aged. All dry-aged steaks include kiwi chimichurri and your choice of one signature side.", img: "dish-tomahawk", alt: "Dry-aged tomahawk steak on a wooden board with sauces" },
  { name: "Traditional Ceviche", tag: "The Threshold", text: "Tiger shrimp, seasonal fish, octopus, crispy squid, ahi leche de tigre, jalapeño, crispy corn, tostones.", img: "dish-ceviche", alt: "Traditional ceviche in a black bowl" },
  { name: "Yucca Pavé & Caviar", tag: "The Threshold", text: "Citrus-lime crème fraîche, crispy yucca chips.", img: "dish-yucca", alt: "Yucca pavé topped with caviar" },
  { name: "Branzino", tag: "The Passage", text: "Kiwi chimichurri, fresh herb salad, mojo rojo.", img: "dish-branzino", alt: "Whole grilled branzino with herbs" },
];

export const eventTypes = [
  { name: "Intimate dinners", text: "A table, a room and a menu shaped around your guests.", img: "ev-dinner", alt: "Table set with shared plates, seen from above" },
  { name: "Milestone celebrations", text: "Birthdays, anniversaries and the nights worth marking.", img: "ev-milestone", alt: "Champagne being placed in a gold ice bucket" },
  { name: "Stylish social affairs", text: "Cocktails, music and a room with its own atmosphere.", img: "ev-social", alt: "Brunch cocktails and Champagne on ice" },
  { name: "Corporate events", text: "Team dinners, client evenings and company celebrations.", img: "ev-corporate", alt: "Candlelit tables along the dining room" },
];

export const eventsCopy =
  "At Cielo Supper Club, private events are more than gatherings—they are immersive experiences where elevated Latin-inspired cuisine, vibrant energy, and exceptional hospitality come together. Whether you’re hosting an intimate dinner, a milestone celebration, a stylish social affair, or a corporate event, our versatile spaces provide the perfect backdrop for unforgettable moments.";

export const faqs = [
  { q: "How do I reserve a table?", a: "Reservations are taken online through OpenTable. Use any Reserve button on this site, or call us at (571) 728-2444." },
  { q: "Where is Cielo?", a: "1137 N Highland St, Arlington, VA 22201, in the heart of Clarendon and just steps from the Clarendon Metro." },
  { q: "Can I host a private event or bring a large group?", a: "Yes. Send the request form on the Private Events page or email events@cieloarlington.com, and our events team will reply with options." },
  { q: "Which menus do you serve?", a: "Dinner, brunch, dessert, happy hour and late night, plus a full cocktail, wine and spirits list. Every current menu is on the Menus page." },
  { q: "Is there music?", a: "By night, high-resolution LED walls and an elite sound system set the backdrop for DJs, cocktails and connection." },
];
