import type { Product } from "@/data/products";
export type EncyclopediaEntry = { image: string; melody: string; story: string };
/** Original editorial interpretations of catalog imagery; not film plots, lyrics or licensing claims. */
const entries: Record<string, { ro: EncyclopediaEntry; en: EncyclopediaEntry }> = {
  "falling-in-love": {
    ro: {
      image:
        "O inimă conturează delicat mesajul de pe lemnul deschis al capacului. Gravura ornamentală continuă pe celelalte laturi, iar marginile mai închise subliniază textura lemnului. Este o imagine a afecțiunii exprimate printr-un gest simplu, ales cu grijă.",
      melody:
        "Can’t Help Falling in Love evocă o declarație de iubire care se regăsește în numeroase amintiri de cuplu. Titlul gravat creează legătura dintre imaginea inimii și tema muzicală. Manivela pune mecanismul în mișcare, cu un sunet discret, specific unei cutiuțe mecanice. Audiția online va fi adăugată după înregistrarea și verificarea fragmentului.",
      story:
        "Poate fi o aniversare sau o seară obișnuită, când alegi să îi amintești cuiva cât înseamnă pentru tine. Îți întinzi palma cu o cutiuță mică. Capacul se ridică și mesajul apare. Sunt câteva clipe în care recunoști povestea voastră, cu toate gesturile mici care au adus-o aici.",
    },
    en: {
      image:
        "A heart gently frames the message engraved into the lid’s pale wood. Ornamental engravings continue along the sides, while darker edges bring out the wood texture. It is an image of affection expressed through a simple, carefully chosen gesture.",
      melody:
        "Can’t Help Falling in Love evokes a declaration of love woven into countless couples’ memories. The engraved title connects the heart imagery with the musical theme. The hand crank operates the movement, producing the gentle sound of a mechanical music box. An online sample will follow once it has been recorded and checked.",
      story:
        "It might be an anniversary or an ordinary evening when you choose to remind someone how much they mean to you. You hold out a small box. The lid lifts and the message appears. For a few moments you recognise your shared story, and all the little gestures that brought you here.",
    },
  },
  "hp-keeper": {
    ro: {
      image:
        "Numele Harry Potter se desprinde dintr-un fundal în care albastrul întâlnește lumina aurie. Ornamentele lemnului închis continuă atmosfera unei biblioteci cu secrete. Imaginea vorbește despre curiozitate: acel impuls de a mai deschide o carte, de a mai rămâne puțin într-o lume care ți-a devenit familiară.",
      melody:
        "Hedwig’s Theme, compusă de John Williams pentru universul cinematografic Harry Potter, poartă numele bufniței lui Harry. Tema îmbină uimirea cu misterul: promisiunea că, dincolo de lucrurile obișnuite, începe o aventură. În cutiuță, fragmentul mecanic păstrează această invitație la descoperire. Câteva note pot deveni drumul tău înapoi spre o poveste preferată.",
      story:
        "Cartea a rămas deschisă lângă fotoliu. Pe raft, un dar mic așteaptă să fie descoperit. Îl deschizi, rotești manivela și recunoști senzația unei seri în care nu voiai să se termine povestea. Pentru câteva clipe, graba nu mai are loc aici. Apoi închizi capacul, cu zâmbetul acela al lucrurilor regăsite.",
    },
    en: {
      image:
        "The Harry Potter name stands against blue and golden light. The dark wooden ornaments extend the feeling of a library with secrets. It is an image about curiosity: the impulse to open another book and spend a little longer in a world that has become familiar, one small detail at a time.",
      melody:
        "Hedwig’s Theme, composed by John Williams for the Harry Potter films, takes its name from Harry’s owl. It balances wonder with mystery: the promise that an adventure begins beyond the ordinary. In this box, a mechanical passage carries that invitation to discover. A few notes can become your way back to a favourite story.",
      story:
        "A book lies open beside the armchair. On the shelf, a small gift waits to be discovered. You lift its lid, turn the crank and remember an evening when you did not want the story to end. For a moment, there is no room for hurry. You close the lid with the smile of finding something familiar again.",
    },
  },
  "got-winter": {
    ro: {
      image:
        "Lupul și mesajul Winter Is Coming dau lemnului închis o expresie sobră, ușor de recunoscut. Contrastul dintre desenul auriu și suprafața întunecată amintește de emblemele păstrate într-o cronică. Este un reper vizual pentru cine iubește poveștile cu familii, alegeri dificile și lumi în care fiecare simbol are greutate.",
      melody:
        "Tema principală Game of Thrones este compusă de Ramin Djawadi și însoțește genericul serialului. Are aerul unui drum care se deschide peste o hartă: înaintează, adună tensiune și pregătește o lume de povești. În această cutiuță, fragmentul mecanic apropie tema de un gest personal. Lupul de pe lemn și melodia devin două repere ale aceleiași atmosfere epice.",
      story:
        "Afară se lasă frigul, iar în bibliotecă rămâne o lumină caldă. Printre volumele preferate, lupul de pe o cutiuță îți atrage privirea. O deschizi și lași câteva note să aducă înapoi serile de discuții despre personaje și alegeri imposibile. Darul nu spune cine câștigă povestea. Îți amintește cu cine ți-a plăcut să o urmărești.",
    },
    en: {
      image:
        "The wolf and the Winter Is Coming message give the dark wood a restrained, recognisable character. Gold against the dark surface recalls an emblem preserved in a chronicle. It is a visual reference for someone drawn to stories of families, difficult choices and worlds where even a small symbol carries meaning.",
      melody:
        "Ramin Djawadi composed the Game of Thrones main title theme for the series’ opening credits. It feels like a journey unfolding across a map: moving forward, gathering tension and opening a world of stories. Here, a mechanical passage brings that theme into a personal gesture. The wooden wolf emblem and melody become two details of the same epic atmosphere.",
      story:
        "The evening turns cold outside, but a warm light stays on in the library. Among favourite books, a wolf on a small wooden box catches your eye. A few notes bring back conversations about characters and impossible choices. This gift does not tell you who wins the story. It reminds you who you enjoyed watching it with.",
    },
  },
  kitten: {
    ro: {
      image:
        "O pisicuță privește o lună luminoasă, înconjurată de stele și fluturi. Lemnul deschis și expresia curioasă a puiului fac scena tandră, fără să îi ia aerul de poveste. Poți vedea în ea apropierea de un animal drag sau bucuria de a observa ceva mic. Sensul cel mai frumos rămâne cel pe care îl găsește destinatarul.",
      melody:
        "You Are My Sunshine spune, chiar din titlu, câtă lumină poate aduce cineva drag într-o zi obișnuită. În cutiuța cu pisicuță și lună se aude refrenul. Melodia însoțește un gest simplu de apropiere: ridici capacul, rotești manivela și îi faci loc unui răgaz. Imaginea delicată și sunetul mecanic se întâlnesc într-un dar pentru cineva care iubește pisicile, amintirile și micile surprize. Povestea lui continuă cu sensul pe care i-l dăruiești tu.",
      story:
        "Pe birou, ziua s-a strâns în liste și lucruri de făcut. Ridici capacul unui dar primit de la cineva care știe cât iubești pisicile. Pisicuța pare încă mirată de mica ei lună, iar câteva note îți schimbă ritmul. Îți amintești un gest blând, nu o ocazie bifată. Pentru acel răgaz, cutiuța și-a găsit deja locul.",
    },
    en: {
      image:
        "A kitten gazes at a glowing moon among stars and butterflies. Light wood and the kitten’s curious expression make the scene tender without losing its storybook atmosphere. You might see the closeness of a beloved pet or the pleasure of noticing something small. Its most personal meaning belongs to the person receiving it.",
      melody:
        "You Are My Sunshine says, in its title, how much light someone dear can bring to an ordinary day. The Kitten and Moon music box plays the chorus. The melody accompanies a simple gesture of closeness: open the lid, turn the crank and make room for a quiet moment. The delicate illustration and mechanical sound come together in a gift for someone who loves cats, memories and small surprises. Its story continues with the meaning you give it.",
      story:
        "Your desk has filled with lists and things to do. You open a small gift from someone who knows how much you love cats. The kitten still seems amazed by its little moon, and a few notes change your pace. You remember a gentle gesture rather than an occasion ticked off. The box has already found its place.",
    },
  },
  halloween: {
    ro: {
      image:
        "Castelul, dovlecii, fantomele și luna alcătuiesc o scenă de Halloween cu multă culoare. Exteriorul întunecat și siluetele decorative continuă același joc dintre mister și imaginație. Nu este o imagine făcută să sperie, ci o invitație la povești de toamnă. Se potrivește unui raft pe care lucrurile neobișnuite sunt primite cu un zâmbet.",
      melody:
        "Tema de Halloween aduce latura jucăușă a misterului: curiozitate, mișcare și aerul unei seri în care orice obiect ar putea ascunde o poveste. Alături de castelul și dovlecii de pe capac, câteva note dau scenei un început. Fragmentul mecanic se ascultă de aproape, ca un mic ritual de toamnă. Poți păstra atmosfera aceasta și după ce se încheie sărbătoarea.",
      story:
        "E o seară de toamnă, iar pe raft apar primele semne ale anotimpului. Între cărți și o lumină caldă, o cutiuță mică ascunde un castel plin de culoare. Ridici capacul și pornești melodia, ca un început de poveste spusă între prieteni. Misterul nu cere o noapte specială. Uneori, ajunge curiozitatea de a deschide un dar.",
    },
    en: {
      image:
        "A castle, pumpkins, ghosts and the moon create a colourful Halloween scene. The dark exterior and decorative silhouettes continue the balance of mystery and imagination. This is an invitation to autumn stories rather than a frightening image. It belongs on a shelf where unusual little objects are welcomed with a smile.",
      melody:
        "The Halloween theme explores the playful side of mystery: curiosity, movement and the feeling that any small object might hold a story. Beside the lid’s castle and pumpkins, a few notes give the scene its opening. The mechanical passage invites close listening, like a little autumn ritual. You can keep that atmosphere long after the holiday has passed.",
      story:
        "It is an autumn evening and the first signs of the season appear on the shelf. Between books and a warm light, a small box holds a colourful castle. You lift the lid and start its melody, like the opening of a story shared with friends. Mystery does not need a special night. Sometimes, the curiosity to open a gift is enough.",
    },
  },
  sunshine: {
    ro: {
      image:
        "Un soare zâmbitor și mesajul de pe capac transformă lemnul închis într-un gest luminos. Ornamentele exterioare îi dau un aer clasic, iar desenul simplu păstrează accentul pe afecțiune. Nu are nevoie de un destinatar anume: poate vorbi despre partener, familie sau un prieten. Îl alegi pentru persoana care face o zi obișnuită mai bună.",
      melody:
        "You Are My Sunshine a fost făcută cunoscută de înregistrarea lui Jimmie Davis din 1940. Imaginea soarelui vorbește aici despre omul care îți luminează viața, iar apropierea se împletește cu dorul. Mesajul de pe capac păstrează partea luminoasă a acestei legături. În câteva note mecanice, darul poate spune simplu: prezența ta face zilele mele mai bune.",
      story:
        "Nu e nevoie să fie aniversare. Ai găsit un dar pentru omul care îți răspunde când ai nevoie și îți face loc în zilele lui. Îi dai cutiuța fără un discurs lung. Când deschide capacul, mesajul și melodia spun destul. De atunci, pe un raft sau pe birou, rămâne un semn mic că cineva se gândește la el.",
    },
    en: {
      image:
        "A smiling sun and the message on the lid turn dark wood into a warm gesture. Exterior ornaments lend a classic feel, while the simple drawing keeps affection at the centre. It need not be for one particular relationship: a partner, relative or friend can be your sunshine. Choose it for someone who makes an ordinary day better.",
      melody:
        "Jimmie Davis’s 1940 recording helped make You Are My Sunshine widely known. Its sunshine image speaks of someone who brightens your life, with closeness intertwined with longing. The lid’s message keeps the warm side of that connection in view. Through a few mechanical notes, the gift can express something simple: your presence makes my days better.",
      story:
        "It does not have to be an anniversary. You have found a gift for the person who answers when you need them and makes room for you in their days. You give the box without a long speech. The lid’s message and melody say enough. On a shelf or desk, a small reminder stays: someone is thinking of them.",
    },
  },
};
export function productEncyclopedia(product: Product, english: boolean): EncyclopediaEntry {
  const entry = entries[product.id];
  if (entry) return english ? entry.en : entry.ro;
  // Catalog-only fallback for unpublished/new models: no invented image details or music history.
  return english
    ? {
        image:
          "Look closely at the photographs of this model: the lid, the wooden body and its decorative details tell the visual story. The product image remains your reference for the model you choose. Its meaning can be a favourite world, a shared memory or simply a detail that caught your attention.",
        melody: `${product.melody || "The listed melody"} is the musical reference for this model. Check its current product details and, when available, the actual recording. A hand-cranked mechanism plays a short passage rather than a complete recording. Turn gently and let the pace follow your hand.`,
        story: product.story || product.description,
      }
    : {
        image:
          "Privește fotografiile acestui model: capacul, corpul din lemn și detaliile decorative spun povestea vizuală. Imaginea produsului rămâne reperul pentru cutiuța aleasă. Semnificația poate fi o lume preferată, o amintire împărtășită sau pur și simplu un detaliu care ți-a atras privirea.",
        melody: `${product.melody || "Melodia afișată"} este reperul muzical al acestui model. Verifică detaliile actuale ale produsului și, când există, audiția reală. Mecanismul cu manivelă redă un fragment, nu o înregistrare integrală. Rotește ușor și lasă ritmul să urmeze mișcarea mâinii.`,
        story: product.story || product.description,
      };
}
