import { createFileRoute, Link } from "@tanstack/react-router";
import { getPublicSeller, getPublicReturnBenefit, legalHead } from "@/lib/legal.functions";
import { LegalPage, LegalSection, SellerIdentity } from "@/components/site/LegalPage";

const contents = [
  { id: "comerciant", title: "Comerciantul" },
  { id: "produse-si-prezentare", title: "Produse și prezentare" },
  { id: "comanda-si-confirmarea", title: "Comandă și confirmare" },
  { id: "preturi-si-plata", title: "Prețuri, plăți și beneficii" },
  { id: "atelier-si-cadouri", title: "Personalizare și cadouri" },
  { id: "livrare", title: "Livrare" },
  { id: "retur-si-garantie", title: "Retur și garanție" },
  { id: "experiente-digitale", title: "Experiențe digitale și vot" },
  { id: "utilizare-si-date", title: "Utilizarea site-ului" },
  { id: "sesizari-si-litigii", title: "Sesizări și litigii" },
  { id: "versiuni-si-surse", title: "Versiuni și surse" },
];

export const Route = createFileRoute("/termeni-de-utilizare")({
  loader: async () => {
    const [seller, benefit] = await Promise.all([getPublicSeller(), getPublicReturnBenefit()]);
    return { seller, benefit };
  },
  head: () =>
    legalHead(
      "Termeni și condiții",
      "Condițiile Cutiuța Magică privind comenzile, personalizarea, cadourile, plata, livrarea, returul și drepturile consumatorilor.",
      "/termeni-de-utilizare",
    ),
  component: Terms,
});
function Terms() {
  const { seller, benefit } = Route.useLoaderData();
  return (
    <LegalPage
      theme="termeni"
      title="Termeni și condiții"
      intro="O poveste frumoasă începe cu informații clare. Aici afli cum comanzi, cum pregătim și livrăm cutiuțele și ce drepturi ai în fiecare etapă."
      updatedAt="22 decembrie 2026"
      contents={contents}
      contentsAtEnd
      quickLinks={[
        { id: "preturi-si-plata", title: "Prețuri și plată" },
        { id: "livrare", title: "Livrare" },
      ]}
    >
      <LegalSection id="comerciant" title="Cine administrează magazinul">
        <SellerIdentity seller={seller} />
        <p>
          Acești termeni se aplică utilizării cutiutamagica.eu și comenzilor plasate direct în
          magazin. Achizițiile prin eMAG, Trendyol, Okazii sau alte platforme urmează și condițiile
          comunicate pe platforma respectivă. Pentru detaliile unei astfel de comenzi, folosește și
          canalul de asistență indicat acolo. Drepturile legale ale cumpărătorului rămân aplicabile.
        </p>
      </LegalSection>
      <LegalSection id="produse-si-prezentare" title="Produsele și prezentarea lor">
        <p>
          Comercializăm cutiuțe muzicale și oferim servicii de personalizare. În fișa fiecărui model
          găsești caracteristicile disponibile, melodia, mecanismul, prețul și starea stocului.
          Modele diferite pot interpreta aceeași melodie. Consultă fișa produsului ales pentru a
          verifica designul și detaliile specifice acestuia.
        </p>
        <p>
          Imaginile de prezentare, scenele 3D și audițiile te ajută să descoperi produsele. Nuanțele
          pot varia în funcție de ecran și de fibra lemnului. Decorurile sunt incluse numai dacă fac
          parte din oferta afișată. Caracteristicile convenite rămân cele confirmate pentru comandă.
          În arhivă și în secțiunile dedicate modelelor viitoare poți întâlni și cutiuțe care nu
          sunt disponibile la cumpărare.
        </p>
        <p>
          Denumirile tematice nu indică automat o afiliere sau o licență oficială. Informațiile
          despre producător, origine și eventuale licențe sunt cele comunicate pentru produsul
          concret. Nu reproduce materialele audio sau vizuale fără drepturile necesare.
        </p>
      </LegalSection>
      <LegalSection id="comanda-si-confirmarea" title="Comanda și confirmarea">
        <p>
          În coș poți reuni mai multe cutiuțe și opțiunile aferente. Verifică modelele, cantitățile,
          personalizările, datele de contact și adresa înainte de trimiterea comenzii. La finalizare
          se verifică disponibilitatea produselor și se afișează costul metodei de livrare alese.
        </p>
        <p>
          Mesajul automat de primire confirmă înregistrarea solicitării. Acceptarea comenzii și
          detaliile livrării se comunică separat. Dacă sunt necesare clarificări privind
          disponibilitatea, personalizarea sau transportul, îți cerem acordul înainte de finalizare.
          Păstrează numărul comenzii și mesajele de confirmare pentru urmărire și asistență.
        </p>
        <p>
          Poți cere corectarea sau anularea unei comenzi contactându-ne cu numărul ei. Dacă
          expedierea a început deja, poți exercita drepturile de retragere în condițiile legii.
          Clarificăm împreună eventualele erori de afișare. Orice modificare a unei comenzi
          acceptate se face cu acordul tău, în condițiile legii.
        </p>
      </LegalSection>
      <LegalSection id="preturi-si-plata" title="Prețuri, promoții și plată">
        <p>
          Prețurile și totalul sunt afișate în moneda indicată la finalizarea comenzii. Societatea
          este neplătitoare de TVA. Înainte de confirmare vezi costul produselor, reducerile
          aplicabile, transportul și serviciile suplimentare selectate. Afișarea orientativă într-o
          altă monedă nu schimbă moneda efectivă a plății.
        </p>
        <p>
          Promoțiile și codurile de reducere se aplică potrivit condițiilor afișate. Pentru ofertele
          de volum contează numărul de produse eligibile. Totalul confirmat în checkout este cel
          aferent combinației de produse, beneficii și servicii alese.
        </p>
        <p>
          Sunt disponibile numai metodele de plată afișate și active în checkout. Pentru plata cu
          cardul, introduci datele în interfața procesatorului. Magazinul nu solicită prin e-mail
          codul PIN, parola bancară sau codul de autorizare. Plata online se consideră confirmată
          după validarea tranzacției. Dacă alegi rambursul, modalitatea de achitare depinde de
          serviciul de livrare selectat.
        </p>
        <p>
          Pentru comenzile directe, factura se transmite electronic după confirmarea primirii
          coletului, conform fluxului de facturare și termenelor legale aplicabile. Păstrează o
          adresă de e-mail validă pentru documentele comenzii. Pentru achizițiile prin marketplace,
          urmează și circuitul documentelor disponibil pe platformă.
        </p>
        <p>
          <strong>Magic Rewards.</strong> Programul acordă stele pentru activitățile eligibile
          afișate în cont. O Magic Star valorează un leu la activarea beneficiului. Stelele se
          transformă în reducere prin codul generat din cont și nu pot fi retrase în numerar.
          Recenziile sunt recompensate după aprobare, comenzile după livrare, iar distribuirile au
          limita zilnică afișată. Activitățile duplicate, automate ori devenite neeligibile pot fi
          verificate și corectate conform regulilor programului.
        </p>
      </LegalSection>
      <LegalSection id="atelier-si-cadouri" title="Personalizare, cadouri și comenzi corporate">
        <p>
          În <Link to="/personalizeaza">Atelierul Cutiuța Magică</Link> alegi dintre variantele și
          melodiile disponibile. Verifică imaginea, încadrarea pe capac, textul, opțiunile și
          cantitatea din rezumatul personalizării înainte de confirmare. Dacă revii la editare,
          verifică din nou toate detaliile. Reprezentarea pe ecran poate diferi ușor de finisajul
          fizic, în limitele caracteristicilor convenite.
        </p>
        <p>
          Pentru fotografii, logo-uri și mesaje, transmite materiale pe care ai dreptul să le
          folosești în scopul ales. Dacă o imagine necesită ajustări tehnice pentru realizare,
          clarificăm cu tine varianta înainte de producție. Condițiile legale de retragere pentru
          bunurile personalizate sunt explicate mai jos, în secțiunea despre retur.
        </p>
        <p>
          Prin serviciul de <Link to="/cadouri-din-strainatate">cadouri din străinătate</Link> poți
          achita online un cadou pentru o persoană din România, cu opțiunile disponibile pentru
          felicitare și parfum. Verifică datele destinatarului și asigură-te că ai dreptul să le
          comunici pentru livrare. Destinatarul primește coletul deja achitat, iar documentele
          fiscale se transmit cumpărătorului.
        </p>
        <p>
          Pentru <Link to="/cadouri-corporate">cadouri corporate și comenzi în volum</Link>,
          configuratorul afișează o valoare estimativă. Trimiterea cererii de ofertă nu reprezintă o
          comandă fermă. Cantitatea, designul, prețul final, transportul și termenul sunt convenite
          înainte de confirmarea proiectului. Pentru clienții persoane juridice se aplică condițiile
          comerciale convenite și dispozițiile legale relevante.
        </p>
      </LegalSection>
      <LegalSection id="livrare" title="Livrare">
        <p>
          Serviciile, destinațiile și costurile disponibile sunt confirmate la comandă. Pentru
          lockere, contează disponibilitatea punctului selectat și condițiile curierului. Estimarea
          transportului se afișează dacă metoda disponibilă o furnizează. În celelalte situații,
          termenul se confirmă la expediere.
        </p>
        <p>
          Timpul de pregătire în atelier precedă transportul. Dacă alegi procesarea prioritară,
          comanda are prioritate în pregătire, iar timpul de tranzit al curierului se tratează
          separat. O estimare de transport reprezintă un interval orientativ, cu excepția unui
          termen garantat explicit și convenit la comandă. În lipsa unui alt termen convenit, se
          aplică regula legală a livrării în maximum 30 de zile de la încheierea contractului, fără
          întârzieri nejustificate.
        </p>
        <p>
          Primești detaliile expedierii după predarea coletului. Consultă pagina de{" "}
          <Link to="/livrare">livrare și urmărire</Link> și notificările curierului pentru pașii
          următori. Dacă observi o deteriorare, o întârziere sau un colet lipsă, contactează-ne cât
          mai curând. Fotografiile pot ajuta la soluționare, iar drepturile legale rămân aplicabile.
        </p>
      </LegalSection>
      <LegalSection id="retur-si-garantie" title="Retur și garanție">
        <p>
          Pentru cumpărăturile online eligibile, consumatorii pot comunica retragerea în 14 zile de
          la primirea bunurilor, fără a justifica decizia. Dacă produsele din aceeași comandă sosesc
          separat, termenul se calculează de la primirea ultimului produs, în condițiile legii.
          Pentru exercitarea retragerii și detaliile expedierii înapoi, consultă{" "}
          <Link to="/retur">politica și formularul de retur</Link>. Poți comunica retragerea și
          printr-o declarație neechivocă trimisă prin e-mail.
        </p>
        <p>
          După comunicarea retragerii, ai în mod obișnuit 14 zile pentru a trimite produsul înapoi.
          Costul direct al returului îți poate reveni dacă ai fost informat înainte de comandă.
          Restituirea sumelor datorate, inclusiv costul livrării standard, se face în maximum 14
          zile de la comunicarea retragerii. Putem aștepta primirea produsului sau dovada
          expedierii, în funcție de care ajunge prima, dacă legea permite această amânare.
        </p>
        <p>
          În cazul bunurilor realizate după specificațiile consumatorului sau personalizate în mod
          clar, dreptul de retragere poate fi exceptat în condițiile prevăzute de lege. Garanția
          legală de conformitate se aplică și pentru aceste bunuri.
        </p>
        {benefit && <p>{benefit}</p>}
        <p>
          Pentru bunurile noi, garanția legală de conformitate este de doi ani. Dacă primești o
          cutiuță neconformă, ai dreptul la remediile prevăzute de OUG 140/2021, fără costuri în
          cazurile în care răspunderea revine vânzătorului. Descrie-ne problema și indică numărul
          comenzii pentru a putea evalua solicitarea și a-ți comunica pașii următori.
        </p>
      </LegalSection>
      <LegalSection id="experiente-digitale" title="Experiențe digitale, Jurnalul și Vot Magic">
        <p>
          <Link to="/asistent-cadouri">Asistentul de cadouri</Link> și{" "}
          <Link to="/mesaje-si-urari">biblioteca de mesaje și urări</Link> oferă sugestii pe baza
          alegerilor tale. Poți explora recomandările, adapta mesajele și verifica în catalog
          disponibilitatea produselor înainte de a comanda.
        </p>
        <p>
          În <Link to="/felicitari-personalizate">editorul de felicitări</Link>, crearea și
          descărcarea digitală sunt gratuite. Dacă alegi să adaugi o felicitare tipărită la o
          cutiuță, costul apare în coș și se confirmă la comandă. Verifică textul și designul
          înainte de confirmare. Îți păstrezi drepturile legale pentru serviciile și produsele
          achiziționate.
        </p>
        <p>
          Votul Magic exprimă preferința pentru o posibilă cutiuță viitoare, fără obligație de
          cumpărare. Înscrierea pentru notificarea apariției unui model este opțională și distinctă
          de newsletter. Lansarea și disponibilitatea se confirmă separat. Poți renunța la
          notificare prin opțiunea oferită pentru acest serviciu.
        </p>
        <p>
          Jurnalul Cutiuței, ghidurile și audițiile au scop de informare și inspirație. Poți
          distribui legături către paginile publice folosind funcțiile disponibile. Reutilizarea
          imaginilor, textelor și înregistrărilor trebuie să respecte drepturile de autor și
          licențele aplicabile.
        </p>
      </LegalSection>
      <LegalSection id="utilizare-si-date" title="Utilizare responsabilă și date personale">
        <p>
          Folosește date reale pentru comandă și protejează accesul la conturile tale. Nu încerca
          accesarea neautorizată, perturbarea serviciului ori copierea datelor altor persoane.
          Restricționarea utilizării abuzive nu afectează drepturile asociate comenzilor deja
          încheiate.
        </p>
        <p>
          <Link to="/politica-de-confidentialitate">Politica de confidențialitate</Link> explică
          modul de prelucrare a datelor, inclusiv în Atelier, la vot și în serviciile pentru
          cadouri. Poți gestiona preferințele opționale de comunicare și cookie-uri. Confirmările,
          factura și notificările necesare unei comenzi sunt distincte de comunicările promoționale.
        </p>
      </LegalSection>
      <LegalSection id="sesizari-si-litigii" title="Sesizări și soluționarea litigiilor">
        <p>
          Scrie-ne la adresa de contact de mai sus pentru a căuta o soluție. Consumatorii pot
          utiliza{" "}
          <a href="https://reclamatiisal.anpc.ro" target="_blank" rel="noopener noreferrer">
            platforma SAL a ANPC
          </a>{" "}
          sau se pot adresa instanțelor competente. Drepturile obligatorii ale consumatorilor,
          inclusiv cele aplicabile în țara lor când legea o prevede, rămân protejate.
        </p>
        <p>
          Pentru asistență în cazul unei achiziții transfrontaliere poți consulta{" "}
          <a href="https://eccromania.ro" target="_blank" rel="noopener noreferrer">
            Centrul European al Consumatorilor România
          </a>
          .
        </p>
      </LegalSection>
      <LegalSection id="versiuni-si-surse" title="Versiuni și surse">
        <p>
          Actualizăm termenii pe măsură ce evoluează magazinul și cerințele legale. Comenzile
          încheiate păstrează condițiile acceptate, cu respectarea normelor obligatorii aplicabile.
          Poți păstra o copie a acestei pagini prin funcția de imprimare a browserului.
        </p>
        <p>
          Repere: <a href="https://legislatie.just.ro/Public/DetaliiDocument/257047">OUG 34/2014</a>
          , <a href="https://legislatie.just.ro/Public/DetaliiDocumentAfis/250044">OUG 140/2021</a>,{" "}
          <a href="https://legislatie.just.ro/Public/DetaliiDocument/310590">
            Ordinul ANPC 270/2026
          </a>
          .
        </p>
      </LegalSection>
    </LegalPage>
  );
}
