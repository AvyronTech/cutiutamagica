import { journalEditorialPhoto } from "../media";
import type { JournalArticle } from "../types";

export const cumAlegiUnEasybox: JournalArticle = {
  id: "cum-alegi-un-easybox",
  theme: "magazin",
  tone: "delivery",
  published: "2026-12-21",
  modified: "2026-12-22",
  order: 5,
  hero: journalEditorialPhoto("alege-easybox"),
  shareImage: "/jurnal/partajare/alege-easybox-editorial-v2.jpg",
  toc: true,
  cta: { kind: "delivery" },
  related: ["atelierul-de-personalizare", "cat-de-mica-e-o-cutiuta"],
  copy: {
    ro: {
      slug: "cum-alegi-un-easybox-si-unde-vezi-termenul",
      title: "Cum alegi un easybox și unde vezi termenul",
      seoTitle: "Cum alegi un easybox la comandă și unde vezi termenul | Jurnalul Cutiuței",
      description:
        "Pașii prin care alegi un SAMEDAY easybox la finalizarea comenzii, unde apar tariful și termenul estimat și ce înseamnă, de fapt, o estimare de transport.",
      summary: "Pașii de pe hartă, tariful punctului ales și locul în care apare termenul estimat.",
      intro:
        "Uneori surpriza trebuie să rămână secretă până în ultimul moment, iar ridicarea de la locker poate fi cea mai comodă alegere. Poți alege SAMEDAY easybox în localitatea ta, verifica tariful disponibil și decide dacă ridici coletul în drum spre casă sau birou.",
      heroAlt: "Un colet mic în hârtie kraft, ridicat din compartimentul unui locker",
      heroCaption: "Ridicarea unui colet de la locker. Scenă editorială ilustrativă.",
      shareText:
        "Harta, punctul, tariful și termenul estimat: cum alegi un easybox pentru cutiuța ta muzicală.",
      body: [
        { type: "h2", id: "unde", text: "Unde faci alegerea" },
        {
          type: "p",
          text: "În etapa de livrare selectezi lockerul din harta punctelor disponibile. Estimarea din pagina produsului te ajută să îți planifici darul, iar suma finală de transport apare în rezumat înainte de confirmarea comenzii.",
        },
        { type: "h2", id: "harta", text: "Cum găsești punctul pe hartă" },
        {
          type: "list",
          items: [
            "La livrare alegi varianta easybox și deschizi selectorul „Alege Easybox pe hartă”.",
            "Scrii localitatea, strada sau numele punctului. De exemplu: „Cluj-Napoca, Mărăști”.",
            "Punctele apropiate apar într-o listă și pe hartă. Apeși pe cel dorit, din oricare dintre ele.",
            "Confirmi alegerea. Numele și adresa punctului rămân afișate, cu un buton „Schimbă” dacă te răzgândești.",
          ],
        },
        {
          type: "note",
          text: "Verifică dacă punctul ales acceptă ramburs. Dacă plata la ridicare este disponibilă, la SAMEDAY easybox achiți cu cardul bancar. Altfel, poți alege plata online sau un alt punct.",
        },
        { type: "h2", id: "tariful", text: "Unde vezi tariful" },
        {
          type: "p",
          text: "După completarea datelor și alegerea lockerului, confirmă tariful punctului ales. Pentru comenzi eligibile, transportul este gratuit de la 300 lei după reduceri. Prețul exact al transportului și totalul comenzii apar înainte să confirmi.",
        },
        { type: "h2", id: "termenul", text: "Unde vezi termenul" },
        {
          type: "p",
          text: "În aceeași casetă cu tariful apare rândul estimarea disponibilă pentru transport după predarea coletului. Timpul de pregătire se ia în calcul separat.",
        },
        {
          type: "p",
          text: "Uneori, în locul datei, vezi mențiunea că prețul este final, iar termenul se confirmă la expediere. În acest caz, termenul îl afli din mesajul de expediere.",
        },
        { type: "h2", id: "estimare", text: "Ce înseamnă o estimare" },
        {
          type: "list",
          items: [
            "Estimarea se referă la transport. Pregătirea coletului și zilele nelucrătoare pot muta momentul în care îl primești.",
            "Pentru modelele realizate la comandă, pregătirea poate adăuga timp înainte de predarea către curier.",
            "O dată estimată nu este o programare garantată.",
            "Dacă oferta de transport expiră, actualizează tariful din etapa de livrare înainte de a continua.",
          ],
        },
        { type: "h2", id: "ridicarea", text: "Când coletul ajunge" },
        {
          type: "p",
          text: "Când coletul este în easybox, SAMEDAY îți trimite instrucțiunile de ridicare și codul de acces. Ține telefonul la îndemână și ridică pachetul în intervalul indicat în notificare. Dacă ai ales rambursul, la easybox plata se face cu cardul; nu se acceptă numerar.",
        },
        {
          type: "note",
          text: "Ai nevoie de cutiuță până la o zi anume? Scrie-ne înainte de comandă. Verificăm ce este posibil pentru destinația ta, fără să promitem un interval pe care curierul nu îl poate confirma.",
        },
      ],
      cta: {
        eyebrow: "Toate detaliile, într-un singur loc",
        title: "Livrarea comenzii",
        text: "Curier la adresă sau easybox, costuri, plată și urmărirea coletului.",
        label: "Vezi opțiunile de livrare",
      },
    },
    en: {
      slug: "how-to-choose-an-easybox-and-where-to-see-the-delivery-estimate",
      title: "How to choose an easybox and where to see the delivery estimate",
      seoTitle:
        "Choosing an easybox locker and reading the delivery estimate | The Cutiuța Journal",
      description:
        "The steps for choosing a SAMEDAY easybox locker at checkout, where the rate and the estimated date appear, and what a transport estimate really means.",
      summary: "The steps on the map, the rate for your locker and where the estimate is shown.",
      intro:
        "Sometimes a gift needs to remain a surprise until the last moment, and collecting it from a locker may be the most convenient choice. Pick an available SAMEDAY easybox in Romania, review the delivery rate and decide whether to collect the gift on your way home or from work.",
      heroAlt: "A small kraft-wrapped parcel being collected from a locker compartment",
      heroCaption: "Collecting a parcel from a locker. Illustrative editorial scene.",
      shareText:
        "The map, the locker, the rate and the estimate: how to choose an easybox for your music box.",
      body: [
        { type: "h2", id: "where", text: "Where you make the choice" },
        {
          type: "p",
          text: "In the delivery step, choose your locker from the map of available collection points. The estimate on the product page helps you plan the gift, and the final shipping amount appears in the order summary before confirmation.",
        },
        { type: "h2", id: "map", text: "Finding a locker on the map" },
        {
          type: "list",
          items: [
            "Under delivery, select the easybox option and open the locker picker.",
            "Type a town, a street or the name of the locker. For example: “Cluj-Napoca, Mărăști”.",
            "Nearby lockers appear in a list and on the map. Select the one you want from either.",
            "Confirm your choice. The locker's name and address stay on screen, with a button to change it if you think again.",
          ],
        },
        {
          type: "note",
          text: "Some lockers do not allow payment on collection. In the list they are marked as not offering cash on delivery. If you want to pay when you collect, choose another locker or pay online.",
        },
        { type: "h2", id: "rate", text: "Where you see the rate" },
        {
          type: "p",
          text: "After entering your details and choosing a locker, confirm the rate for that location. Delivery is free on eligible orders from 300 lei after discounts. The exact shipping price and order total are shown before confirmation.",
        },
        { type: "h2", id: "estimate", text: "Where you see the estimate" },
        {
          type: "p",
          text: "The same card that shows the rate also shows the estimated transport time after hand-over, followed by a date. That is the transport estimate: time counted from the moment the parcel is handed to the courier.",
        },
        {
          type: "p",
          text: "Sometimes, instead of a date, you will see a note that the price is final and the timing is confirmed on dispatch. In that case you learn the timing from the dispatch message.",
        },
        { type: "h2", id: "meaning", text: "What an estimate means" },
        {
          type: "list",
          items: [
            "The estimate covers transport. Preparing the parcel and non-working days can shift the moment you receive it.",
            "For made-to-order models, preparation may add time before the parcel is handed to the courier.",
            "An estimated date is not a guaranteed appointment.",
            "If the delivery quote expires, refresh the rate in the delivery step before continuing.",
          ],
        },
        { type: "h2", id: "collection", text: "When the parcel arrives" },
        {
          type: "p",
          text: "When the parcel is in the locker, SAMEDAY sends you collection instructions and an access code. Keep your phone handy and collect within the window given in the notification. If you chose to pay on collection, payment at the locker is by card; cash is not accepted.",
        },
        {
          type: "note",
          text: "Need the box by a particular day? Write to us before ordering. We check what is possible for your destination without promising a window the courier cannot confirm.",
        },
      ],
      cta: {
        eyebrow: "Every detail in one place",
        title: "Delivery",
        text: "Courier to your door or easybox, costs, payment and parcel tracking.",
        label: "See the delivery options",
      },
    },
  },
};
