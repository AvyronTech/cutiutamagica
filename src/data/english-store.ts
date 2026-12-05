export const englishStore = {
  "/en": {
    title: "Wooden music boxes from Romania",
    intro:
      "A few turns of a brass handle bring a familiar tune to life. Choose a little wooden box for the song they love, the story they grew up with or the photograph only the two of you remember.",
    heading: "Start with their song",
    body: "Explore the designs and listen to the available recordings before you choose. For a more personal gift, the studio lets you pair a finish and melody with a photograph inside the lid.",
    action: "Explore the music boxes",
    href: "/en/music-boxes",
    scene: "/scenes/music-box-world.webp",
  },
  "/en/music-boxes": {
    title: "Hand-cranked wooden music boxes",
    intro:
      "Look inside each box, compare its finish and discover the tune it plays. The collection below comes from our current shop catalogue.",
    heading: "From the collection",
    body: "Open a product for its photographs, dimensions, availability and a recording where available. Product details and checkout are in Romanian. Prices are in Romanian lei.",
    action: "Explore personalised boxes",
    href: "/en/personalised-music-box",
    scene: "/scenes/catalog-atelier.webp",
  },
  "/en/how-a-music-box-works": {
    title: "How a hand-cranked music box works",
    intro:
      "Lift the lid and turn the handle slowly. Inside, tiny pins on a revolving cylinder pluck the teeth of a metal comb. Each tooth has its own pitch; together they play the tune.",
    heading: "Play it at your own pace",
    body: "A steady turn gives the melody an even rhythm. Place the box on a wooden table and listen to how the surface changes its resonance. Keep the mechanism dry and handle the crank gently.",
    action: "See inside the box · interactive scene",
    href: "/despre-cutiuta",
    scene: "/produse/kitten/3.webp",
  },
  "/en/personalised-music-box": {
    title: "Personalise a music box with your photo",
    intro:
      "Give a favourite photograph a place inside the lid. Choose a beige or black finish, listen to the available melodies and see how your image sits on the box.",
    heading: "A photo that fits the lid",
    body: "Start with the original photo if you have it. Leave a little space around faces so you can adjust the crop without losing a smile. The studio shows the available options, preview and price before you add the box to your cart.",
    action: "Open the personalisation studio (RO)",
    href: "/personalizeaza",
    scene: "/scenes/personalization-box-v2.webp",
  },
  "/en/delivery": {
    title: "Music box delivery in Romania",
    intro:
      "Send a music box to a home address or choose an available SAMEDAY easybox locker at checkout. The delivery options and price appear before you confirm the order.",
    heading: "From our workshop to your door",
    body: "If you are choosing a gift for a particular date, allow time for preparation as well as transport. Keep the order confirmation so you can find your order number and follow the dispatch update.",
    action: "View delivery options and details (RO)",
    href: "/livrare",
    scene: "/scenes/footer-atelier.webp",
  },
  "/en/returns": {
    title: "Returns and warranty for your music box",
    intro:
      "If a gift needs to come back, the shop offers a 14-day return period, including for personalised boxes. You can start a return online and choose to give no reason.",
    heading: "Start with your order number",
    body: "Open the return form, identify your order and the items you want to send back. If a box arrived damaged or the mechanism is faulty, describe what happened so the team can handle the issue under the applicable warranty.",
    action: "Open the return form (RO)",
    href: "/retur#formular-retur",
    scene: "/produse/sunshine/2.webp",
  },
  "/en/gift-ideas": {
    title: "Musical gift ideas for someone you love",
    intro:
      "Think of a song you share, a film they quote or an animal they adore. That small detail can make a wooden music box feel as though it was made just for them.",
    heading: "Choose by occasion",
    body: "For an anniversary, a shared photograph can say more than a long dedication. For a birthday or Secret Santa, start with a favourite character or tune. Our gift guides group ideas by occasion, recipient and interest.",
    action: "Browse the occasion guides (RO)",
    href: "/cadouri",
    scene: "/scenes/dedicated.webp",
  },
  "/en/about-us": {
    title: "Meet Cutiuța Magică",
    intro:
      "Cutiuța Magică is a Romanian shop for small wooden music boxes. Our name means “the magic little box”: lift a lid, turn a handle and a familiar tune fills the room.",
    heading: "Contact the shop",
    body: "For help choosing a melody, checking a design or finding an order, write to contact@cutiutamagica.eu. Include your order number if you already have one.",
    action: "Write to the team",
    href: "mailto:contact@cutiutamagica.eu",
    scene: "/brand/menu-atelier.webp",
  },
  "/en/magic-rewards": {
    title: "Magic Rewards for returning customers",
    intro:
      "Your customer account keeps your orders and Magic Stars together. Open your wallet to see the rewards available to you when you choose your next musical gift.",
    heading: "Find your benefits",
    body: "Sign in with the account you used for your purchase. You can see your balance, check the programme rules and keep track of the occasions you would like to remember.",
    action: "Read the programme rules (RO)",
    href: "/magic-rewards",
    scene: "/scenes/library.webp",
  },
} satisfies Record<
  string,
  {
    title: string;
    intro: string;
    heading: string;
    body: string;
    action: string;
    href: string;
    scene: string;
  }
>;
export type EnglishPath = keyof typeof englishStore;
