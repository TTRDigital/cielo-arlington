/**
 * Built-in content of the redesign (/new). The same shape is stored in the CMS (one document per
 * key below, see sanity/schemaTypes/newDesign.ts, which builds its fields from this file) and the
 * CMS value wins wherever it is filled in; this file is what shows when the CMS has nothing.
 * Client copy is the restaurant's own wording from the current site and its December 2026 menus;
 * prices are left to the menu PDFs.
 */
export type Upload = { asset?: { _ref?: string } };
/** A photo: a built-in file (public/new/img/<file>-l.webp) that an editor can replace by upload. */
export type Img = { file: string; alt: string; upload?: Upload };
/** A short film with its still image. */
export type Vid = { video: string; poster: string; upload?: Upload; posterUpload?: Upload };
/** A document such as a menu PDF: a path or link, replaceable by upload. */
export type Doc = { href: string; upload?: Upload };

const img = (file: string, alt: string): Img => ({ file, alt });
const vid = (name: string): Vid => ({ video: `/new/video/${name}.mp4`, poster: `/new/video/${name}.jpg` });
const pdf = (href: string): Doc => ({ href });
const UP = "/wp-content/uploads/2026";
const seo = (title: string, description: string) => ({ title, description });

export const defaults = {
  newShared: {
    business: {
      name: "Cielo Supper Club",
      phone: "(571) 728-2444",
      street: "1137 N Highland St",
      city: "Arlington, VA 22201",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Cielo+Supper+Club+1137+N+Highland+St+Arlington+VA+22201",
      mapEmbed:
        "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3105.6038223198993!2d-77.09737712378524!3d38.88730514729915!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x89b7b7b880a9a1ad%3A0xfb991600aa3a38dd!2sCielo%20Supper%20Club!5e0!3m2!1sen!2s!4v1781801753534!5m2!1sen!2s",
      reserveUrl: "https://www.opentable.com/r/cielo-reservations-arlington?restref=1506901&lang=en-US&ot_source=Restaurant%20website",
      instagram: "https://www.instagram.com/cielosupperclub/",
      instagramHandle: "@cielosupperclub",
      eventsEmail: "events@cieloarlington.com",
      eventRequestForm: "https://cielosupperclub.tripleseat.com/dynamic_party_request/3986",
      reviewsWidgetId: "d0d1b5b4-0ed1-4fa9-8fd8-d7022cf92510",
    },
    navigation: { menus: "Menus", about: "About", events: "Private Events", gallery: "Gallery", contact: "Contact" },
    labels: { reserve: "Reserve a table", reserveShort: "Reserve", call: "Call", flipHint: "Hover or tap a card to turn it over" },
    seo: seo("Cielo Supper Club | Arlington, VA", "Divine dining, wicked indulgence. Brunch, dinner, cocktails and DJs at Cielo Supper Club in Clarendon, Arlington, VA."),
    menus: [
      { key: "dinner", name: "Dinner", line: "A passage through Heaven & Hell", photo: img("m-dinner", "Ceviche in a black bowl, seen from above"), pdf: pdf(`${UP}/08/Cielo-Food-Menu-UPDATED.pdf`), points: ["The Threshold: appetizers", "Ensalada", "The Passage: entrées", "Dry-Aged Selection", "Signature and à la carte sides"] },
      { key: "cocktails", name: "Cocktails & Beverages", line: "Cielo, Purgatory, Infierno, Inocente", photo: img("m-cocktails", "Bartender garnishing a martini with olives"), pdf: pdf(`${UP}/06/Cielo%20Cocktail%20Menu.pdf`), points: ["Signature cocktails in four chapters", "Wine by the glass and bottle", "Bubbles bottle service", "Spirits: tequila, mezcal, whiskey and more", "Beer and non-alcoholic"] },
      { key: "brunch", name: "Brunch", line: "Late mornings, done properly", photo: img("m-brunch", "Brunch plates with a poached egg and a mimosa"), pdf: pdf(`${UP}/08/Cielo-Brunch-Menu.pdf`), points: ["To start: Cielo Bread Basket, Duck Hash", "Mains: Short Rib Benedict, Sweet Potato Chicken & Waffle", "Sweets", "Mimosas: Heaven, Purgatory or Hell", "Brunch cocktails"] },
      { key: "dessert", name: "Dessert", line: "Final Indulgence", photo: img("m-dessert", "Sauce spooned over a plated dessert at the table"), pdf: pdf(`${UP}/08/Cielo-Dessert-Menu.pdf`), points: ["Corn Flan", "Toffee Pudding", "Passion Fruit Crème Brûlée", "Chocolate Ganache", "Homemade Apple Pie", "Coffee & tea"] },
      { key: "happy-hour", name: "Happy Hour & Late Night", line: "Before dinner, and long after", photo: img("m-happy", "Espresso martini being garnished with coffee beans"), pdf: pdf(`${UP}/08/Cielo-Happy-Hour-Late-Night-Menu.pdf`), points: ["Happy hour food and drinks", "The late night menu", "See the menu for the current selection"] },
    ],
    cocktailChapters: [
      {
        name: "Cielo",
        mood: "Heaven",
        text: "Clean and radiant, where delicate sweetness and refreshing botanicals drift together in harmony.",
        photo: img("ch-cielo", "Martini with olives beside a sidecar on ice"),
        drinks: [
          { name: "Etherium", text: "Tito's Handcrafted Vodka, fresh lemon & lime, agave nectar, blue espuma" },
          { name: "Arcadian Rhythm", text: "Tequila reposado, fresh lemon & lime, cucumber juice, cayenne pepper, agave nectar, Tajín" },
          { name: "En Vuelo", text: "Conniption Butterfly Pea Gin, fresh lemon & lime, agave nectar, Champagne" },
          { name: "Ascension", text: "Banhez mezcal, pressed honeydew, fresh lemon & lime, agave nectar, black volcanic salt" },
        ],
      },
      {
        name: "Purgatory",
        mood: "In between",
        text: "A tension of sweetness, bitterness, and spice, suspended between light and darkness.",
        photo: img("ch-purgatory", "Martini on a marble table in front of a floral print"),
        drinks: [
          { name: "Intrusive Thoughts", text: "Bacardi rum, blueberry syrup, Oloroso sherry, fresh lime, ginger juice, agave nectar, mint" },
          { name: "Betwixt & Between", text: "Empress Elderflower Rose Gin, fresh lemon, fresh herbs, premium tonic" },
          { name: "Internal Conflict", text: "Banhez mezcal & Tito's Handcrafted Vodka, vermouth & olive brine, peri-peri pepper stuffed olives" },
        ],
      },
      {
        name: "Infierno",
        mood: "Hell",
        text: "A fierce collision of heat, bitterness, and dark fruit, forged in fire.",
        photo: img("ch-infierno", "Red cocktail poured into a flute"),
        drinks: [
          { name: "Cielo Sangria", text: "Argentinian Malbec, Hennessy VS Cognac, mixed juice blend, agave nectar, fall fruits & spices" },
          { name: "Den of Iniquity", text: "Tito's vodka, fall spiced apple syrup, Averna amaro, fresh lemon, aromatic bitters" },
          { name: "Carajillo", text: "Licor 43, cold brew, coffee liqueur, cinnamon, nutmeg & cayenne" },
          { name: "Latin Fashioned", text: "Reposado tequila, Banhez mezcal, agave nectar, Xocolatl mole bitters" },
        ],
      },
      {
        name: "Inocente",
        mood: "Non-alcoholic",
        text: "Pure, uplifting, and beautifully balanced, crafted to deliver depth, brightness, and refreshment without compromise.",
        photo: img("ch-inocente", "Pink cocktail garnished with edible flowers"),
        drinks: [
          { name: "Cloud of Happiness", text: "Seedlip Garden 108 (N/A), lemon & lime, agave, blue espuma" },
          { name: "Blessed Spirit", text: "Seedlip Notas de Agave (N/A), cucumber juice, lemon & lime, agave nectar, Tajín" },
        ],
      },
    ],
    eventTypes: [
      { name: "Intimate dinners", text: "A table, a room and a menu shaped around your guests.", photo: img("ev-dinner", "Table set with shared plates, seen from above") },
      { name: "Milestone celebrations", text: "Birthdays, anniversaries and the nights worth marking.", photo: img("ev-milestone", "Champagne being placed in a gold ice bucket") },
      { name: "Stylish social affairs", text: "Cocktails, music and a room with its own atmosphere.", photo: img("ev-social", "Brunch cocktails and Champagne on ice") },
      { name: "Corporate events", text: "Team dinners, client evenings and company celebrations.", photo: img("ev-corporate", "Candlelit tables along the dining room") },
    ],
    questions: [
      { q: "How do I reserve a table?", a: "Reservations are taken online through OpenTable. Use any Reserve button on this site, or call us at (571) 728-2444." },
      { q: "Where is Cielo?", a: "1137 N Highland St, Arlington, VA 22201, in the heart of Clarendon and just steps from the Clarendon Metro." },
      { q: "Can I host a private event or bring a large group?", a: "Yes. Send the request form on the Private Events page or email events@cieloarlington.com, and our events team will reply with options." },
      { q: "Which menus do you serve?", a: "Dinner, brunch, dessert, happy hour and late night, plus a full cocktail, wine and spirits list. Every current menu is on the Menus page." },
      { q: "Is there music?", a: "By night, high-resolution LED walls and an elite sound system set the backdrop for DJs, cocktails and connection." },
    ],
    reviews: { label: "Google reviews", title: "See why Arlington", em: "loves Cielo" },
    closing: {
      label: "Leave your halo at the door",
      title: "Heavenly",
      em: "Feast.",
      after: "Sinful Luxury.",
      text: "A curated experience for the sophisticated and the bold. Join us for brunch, dinner, cocktails, and DJs.",
      eventsButton: "Plan a private event",
    },
    footer: {
      tagline: "Divine dining. Wicked indulgence.",
      visitTitle: "Visit",
      exploreTitle: "Explore",
      bookTitle: "Book",
      reservations: "Reservations",
      privateEvents: "Private events",
      instagram: "Instagram",
      copyright: "Cielo Limited. All rights reserved.",
      place: "Arlington, Virginia",
    },
  },

  newHome: {
    seo: seo("Cielo Supper Club | Dining, Cocktails & Nightlife in Arlington, VA", "Divine dining, wicked indulgence. Brunch, dinner, cocktails and DJs at Cielo Supper Club in Clarendon, Arlington, VA."),
    hero: {
      label: "Supper club · Clarendon, Arlington",
      line1: "Divine Dining.",
      line2: "Wicked",
      em: "Indulgence.",
      text: "A curated experience for the sophisticated and the bold. Join us for brunch, dinner, cocktails, and DJs.",
      menusButton: "View the menus",
      photo: img("hero-dining", "Cielo dining room beneath the cloud video wall"),
      film: vid("dinner"),
      filmTag: "Tonight at Cielo",
    },
    strip: { findLabel: "Find us", callLabel: "Call", reserveLabel: "Reservations", reserveText: "Book on OpenTable", eventsLabel: "Private events", eventsText: "Plan your evening" },
    marquee: ["Brunch", "Dinner", "Cocktails", "DJs", "Private Events", "Late Night"],
    intro: {
      label: "Our kitchen",
      title: "Flavors Worth",
      em: "Sinning For",
      text1: "Our menu is a fusion of American and Spanish flavors. A little heavenly, a little sinful—every bite tells both stories.",
      text2: "Our menu celebrates the flavors of Latin America through bold ingredients, modern techniques, and dishes designed to be shared. Every plate is crafted to bring people together and leave a lasting impression.",
      button: "Our menu",
      film: vid("brunch"),
      facts: [
        { number: "5", text: "Menus, brunch to late night" },
        { number: "60", text: "Days dry-aged steaks" },
        { number: "4", text: "Cocktail chapters" },
      ],
    },
    moods: {
      label: "From first light to last call",
      title: "One room,",
      em: "four moods",
      text: "Cielo changes as the day goes on. Scroll through it.",
      steps: [
        { kicker: "Late morning", title: "Brunch", text: "Short Rib Benedict, Sweet Potato Chicken & Waffle and mimosas three ways: Heaven, Purgatory or Hell.", photo: img("eve-brunch", "French toast and a mimosa at brunch"), linkLabel: "Brunch menu", link: "menu:brunch" },
        { kicker: "Dinner for the saints", title: "Dinner", text: "Our menu celebrates the flavors of Latin America through bold ingredients, modern techniques, and dishes designed to be shared.", photo: img("eve-dinner", "Whole grilled branzino on a white plate"), linkLabel: "Dinner menu", link: "menu:dinner" },
        { kicker: "Cocktails for the naughty", title: "Cocktails", text: "Each cocktail is thoughtfully composed—measured, balanced, and grounded in quality. There’s no excess here—just the quiet temptation of something made well, and made to be remembered.", photo: img("eve-cocktails", "Martini with olives and a sidecar on ice"), linkLabel: "Cocktail menu", link: "menu:cocktails" },
        { kicker: "By night", title: "Nightlife", text: "By night, Cielo transforms. High-resolution LED walls and an elite sound system create a captivating backdrop for music, cocktails, and connection.", photo: img("eve-night", "DJ silhouetted against the video wall"), linkLabel: "About Cielo", link: "/new/about-us/" },
      ],
    },
    dinner: {
      label: "From the dinner menu",
      title: "Dinner for",
      em: "the saints",
      text: "Four plates guests ask for by name, described the way the menu describes them.",
      linkLabel: "See the full dinner menu",
      dishes: [
        { name: "Tableside Tomahawk", tag: "Dry-Aged Selection", text: "32 oz, 60 days dry aged. All dry-aged steaks include kiwi chimichurri and your choice of one signature side.", photo: img("dish-tomahawk", "Dry-aged tomahawk steak on a wooden board with sauces") },
        { name: "Traditional Ceviche", tag: "The Threshold", text: "Tiger shrimp, seasonal fish, octopus, crispy squid, ahi leche de tigre, jalapeño, crispy corn, tostones.", photo: img("dish-ceviche", "Traditional ceviche in a black bowl") },
        { name: "Yucca Pavé & Caviar", tag: "The Threshold", text: "Citrus-lime crème fraîche, crispy yucca chips.", photo: img("dish-yucca", "Yucca pavé topped with caviar") },
        { name: "Branzino", tag: "The Passage", text: "Kiwi chimichurri, fresh herb salad, mojo rojo.", photo: img("dish-branzino", "Whole grilled branzino with herbs") },
      ],
    },
    cocktails: { label: "The cocktail list", title: "Cocktails for", em: "the naughty", text: "The list is written in four chapters. Turn a card over to see what is poured in each.", linkLabel: "Full list" },
    events: {
      label: "Private events",
      title: "More than",
      em: "gatherings",
      text: "At Cielo Supper Club, private events are more than gatherings—they are immersive experiences where elevated Latin-inspired cuisine, vibrant energy, and exceptional hospitality come together. Whether you’re hosting an intimate dinner, a milestone celebration, a stylish social affair, or a corporate event, our versatile spaces provide the perfect backdrop for unforgettable moments.",
      button: "Plan your event",
      photo: img("events-lounge", "Lounge with a round tufted sofa and cocktail tables"),
    },
    visit: { label: "Visit", title: "In the heart of", em: "Clarendon", text: "Just steps from the Clarendon Metro.", addressLabel: "Address", phoneLabel: "Phone", reserveLabel: "Reservations", reserveText: "OpenTable", eventsLabel: "Events" },
    questions: { label: "Good to know", title: "Before you", em: "arrive" },
  },

  newMenu: {
    seo: seo("Menus", "Dinner, cocktails, brunch, dessert, happy hour and late night menus at Cielo Supper Club in Arlington, VA."),
    hero: {
      label: "Menus",
      title: "A passage through",
      em: "Heaven & Hell",
      text: "Our menu is a fusion of American and Spanish flavors. A little heavenly, a little sinful—every bite tells both stories.",
      button: "Choose a menu",
      photo: img("menu-hero", "Yucca pavé with caviar on a black plate"),
    },
    cards: { label: "Five menus", title: "Pick your", em: "temptation", text: "Turn a card over to see what is on each menu, then open it.", linkLabel: "Open menu" },
    chapters: {
      label: "The dinner menu",
      title: "Three",
      em: "chapters",
      text: "Dinner is written as a journey. Each chapter has its own part of the menu.",
      steps: [
        { kicker: "Appetizers", title: "The Threshold", text: "Homemade Pão de Queijo, Braised Lamb Tacos, Traditional Ceviche, Hamachi Crudo, Tiger Prawns, Blue Masa Arepa and Yucca Pavé & Caviar, with the Ensalada course alongside.", photo: img("st-threshold", "Ceviche being finished at the table"), linkLabel: "Open the dinner menu", link: "menu:dinner" },
        { kicker: "Entrées", title: "The Passage", text: "Pan-Seared Salmon, Venezuelan Braised Short Rib, Chilean Sea Bass, Braised Lamb Shank, Skirt Steak, Spaghetti Verde, Branzino and the Cielo Burger.", photo: img("st-passage", "Whole branzino dressed with herbs"), linkLabel: "", link: "" },
        { kicker: "60 days dry aged", title: "Dry-Aged Selection", text: "Tableside Tomahawk, Dry-Aged Ribeye and New York Strip. All dry-aged steaks include kiwi chimichurri and your choice of one signature side.", photo: img("st-dryaged", "Dry-aged tomahawk steak with sauces"), linkLabel: "", link: "" },
      ],
    },
    list: { label: "Every menu", title: "Open a", em: "menu", linkLabel: "View PDF" },
  },

  newAbout: {
    seo: seo("About Us", "Cielo is where high-end dining, immersive atmosphere and sophisticated nightlife come together in the heart of Clarendon, Arlington."),
    hero: { label: "About Cielo", title: "A Vision To Redefine", em: "Arlington Nightlife", photo: img("about-hero", "Dining room booths beside the cloud video wall") },
    who: {
      label: "Who we are",
      lead: "Cielo is where high-end dining, immersive atmosphere, and sophisticated nightlife come together—right in the heart of Clarendon.",
      text: "Just steps from the Clarendon Metro at 1137 N. Highland Street, Cielo offers a bold new take on the modern restaurant and lounge experience people have come to expect in Arlington.",
      photo: img("about-mural", "Hallway with a floral mural and neon light"),
    },
    story: {
      title: "Cielo is where temptation and",
      em: "elegance",
      after: "collide.",
      text1: "An upscale Latin restaurant and supper club in the heart of Arlington, Cielo offers a dining experience inspired by the rich flavors, rhythms, and traditions of Latin America. Here, handcrafted cocktails flow, music sets the mood, and every dish is designed to leave a lasting impression.",
      text2: "As the evening unfolds, Cielo transforms from an intimate dining destination into a vibrant social experience—blurring the line between dinner and nightlife. Come for the cuisine. Stay for the atmosphere.",
      closingLine: "Leave your halo at the door.",
      film: vid("night"),
    },
    beliefs: {
      label: "What we stand for",
      title: "Three things we",
      em: "believe",
      text: "Turn each card over.",
      cards: [
        { number: "I", title: "Connection over chaos", text: "We’ve created a space for those who value connection over chaos, and who seek atmosphere, artistry, and experience in equal measure." },
        { number: "II", title: "Come for the cuisine", text: "An upscale Latin restaurant and supper club in the heart of Arlington, inspired by the rich flavors, rhythms, and traditions of Latin America." },
        { number: "III", title: "Stay for the atmosphere", text: "As the evening unfolds, Cielo transforms from an intimate dining destination into a vibrant social experience—blurring the line between dinner and nightlife." },
      ],
    },
    night: {
      label: "By night",
      title: "By night, Cielo",
      em: "transforms",
      text: "High-resolution LED walls and an elite sound system—on par with world-renowned venues like E11EVEN Miami—create a captivating backdrop for music, cocktails, and connection. Top-tier DJs and a curated ambiance set the tone for a more luxurious night out.",
    },
    founder: {
      label: "Founder",
      name: "Michael Sina",
      text: "Founded by industry veteran Michael Sina, Cielo was designed with intention: to offer a sophisticated, upscale alternative to Arlington’s typical bar scene. We’ve created a space for those who value connection over chaos, and who seek atmosphere, artistry, and experience in equal measure.",
      photo: img("about-michael", "Michael Sina, founder of Cielo"),
    },
  },

  newEvents: {
    seo: seo("Private Events", "Host an intimate dinner, milestone celebration, social affair or corporate event at Cielo Supper Club in Arlington, VA."),
    hero: { label: "Private events", title: "Immersive experiences,", em: "unforgettable moments", button: "Request your date", photo: img("events-hero", "Staircase and neon angel wings at the Cielo entrance") },
    intro: {
      label: "Hosting at Cielo",
      lead: "At Cielo Supper Club, private events are more than gatherings—they are immersive experiences where elevated Latin-inspired cuisine, vibrant energy, and exceptional hospitality come together.",
      text1: "Whether you’re hosting an intimate dinner, a milestone celebration, a stylish social affair, or a corporate event, our versatile spaces provide the perfect backdrop for unforgettable moments.",
      text2: "From chef-curated menus inspired by the flavors of Latin America to handcrafted cocktails, live entertainment, and attentive, personalized service, every detail is thoughtfully designed to create an experience that is both sophisticated and unforgettable.",
    },
    types: { label: "What we host", title: "Four ways to", em: "gather", text: "Turn a card over, then send us your date.", linkLabel: "Request this" },
    included: {
      label: "Every event",
      title: "Thoughtfully",
      em: "designed",
      items: [
        { title: "Chef-curated menus", text: "Inspired by the flavors of Latin America." },
        { title: "Handcrafted cocktails", text: "Composed by our bar team for your guests." },
        { title: "Live entertainment", text: "Music and atmosphere set for your evening." },
        { title: "Personalized service", text: "Attentive hospitality from arrival to last call." },
      ],
    },
    request: { label: "Event request", title: "Tell us about", em: "your event", text: "Send the form and our events team will reply with options." },
    callout: { title: "Private Events & Large Bookings", text: "For private events or large bookings, please contact us at", button: "Email us" },
  },

  newGallery: {
    seo: seo("Gallery", "Photos of the food, cocktails, brunch and nights at Cielo Supper Club in Arlington, VA."),
    hero: {
      label: "Gallery",
      title: "The Essence of",
      em: "Our Kitchen",
      text: "Explore our vibrant gallery showcasing the essence of our restaurant. From mouthwatering dishes to the inviting ambiance, each image tells a story of flavor and warmth.",
    },
    photos: [
      { photo: img("g01", "Sauce poured over ceviche at the table"), tag: "Food" },
      { photo: img("g02", "Brunch table with eggs Benedict and a mimosa"), tag: "Brunch" },
      { photo: img("g03", "Cocktail topped with edible flowers on a red tiled bar"), tag: "Cocktails" },
      { photo: img("g04", "Guests toasting with brunch cocktails"), tag: "Brunch" },
      { photo: img("g05", "Poached egg over toast with hollandaise"), tag: "Brunch" },
      { photo: img("g06", "Crispy yucca chips with caviar, close up"), tag: "Food" },
      { photo: img("g07", "Syrup poured over French toast"), tag: "Brunch" },
      { photo: img("g08", "Champagne bottle on ice"), tag: "Cocktails" },
      { photo: img("g09", "Granola bowl with fresh berries"), tag: "Brunch" },
      { photo: img("g10", "Eggs Benedict with breakfast potatoes"), tag: "Brunch" },
      { photo: img("g11", "Guest cutting into a brunch plate"), tag: "Brunch" },
      { photo: img("g12", "Brunch plates on a marble table"), tag: "Brunch" },
      { photo: img("g13", "Steak and eggs"), tag: "Brunch" },
      { photo: img("g14", "Brunch plate with fruit and a poached egg"), tag: "Brunch" },
      { photo: img("g15", "Granola bowl and French toast"), tag: "Brunch" },
      { photo: img("g16", "Brunch spread with a mimosa"), tag: "Brunch" },
      { photo: img("g17", "Cielo logo and red neon wings in the front window"), tag: "Venue" },
      { photo: img("g18", "Cielo entrance with red neon signs at night"), tag: "Venue" },
      { photo: img("g19", "Red neon angel wings, devil's tail and trident sign"), tag: "Venue" },
      { photo: img("g20", "Guests in the dining room under a colorful video wall"), tag: "Nights" },
      { photo: img("g21", "Violinist performing in front of the video wall"), tag: "Nights" },
      { photo: img("g22", "Guests at candlelit tables beneath a colorful video wall"), tag: "Nights" },
      { photo: img("g23", "Champagne being served at a candlelit table"), tag: "Nights" },
      { photo: img("g24", "Server carrying a Cielo tray of treats"), tag: "Nights" },
    ],
  },

  newContact: {
    seo: seo("Contact Us", "Call, write or visit Cielo Supper Club at 1137 N Highland St, Arlington, VA 22201."),
    hero: { label: "Contact", title: "Get in touch", em: "with us", photo: img("contact-hero", "Bar at Cielo with velvet stools and pendant lights") },
    cards: {
      phoneLabel: "Phone",
      phoneNote: "Tap to call",
      addressLabel: "Address",
      addressNote: "Steps from the Clarendon Metro. Open in Maps",
      reserveLabel: "Reservations",
      reserveText: "Book on OpenTable",
      reserveNote: "Choose a date, time and party size",
      eventsLabel: "Private events & large bookings",
      eventsNote: "For private events or large bookings, please contact us here",
      instagramLabel: "Instagram",
      instagramNote: "See what is happening this week",
    },
    form: {
      title: "Write full details about your question",
      name: "Full name",
      email: "Email",
      phone: "Phone",
      message: "Message",
      button: "Send message",
      sending: "Sending…",
      sentLabel: "Message sent",
      sentText: "Thank you for your message. We will get in touch with you shortly",
      checkFields: "Please check the highlighted fields and try again.",
      failed: "The message could not be sent. Please call (571) 728-2444.",
    },
    directions: "Get directions",
    questions: { label: "Good to know", title: "Common", em: "questions" },
  },
};

export type Content = typeof defaults;
export const DOC_IDS = Object.keys(defaults) as (keyof Content)[];
