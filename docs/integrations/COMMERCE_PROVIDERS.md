# Infrastructură comercială și integrări

Actualizat: 2026-12-15

Verificarea live din 19 octombrie a confirmat Oblio Nelimitat, SMS 2FA și cota de 0% pentru neplătitor prin API. Oblio vede șase conturi Revolut; titularul a decis să nu restrângem integrarea acum. Stripe Account ID a fost salvat și cheia a fost reverificată; checkoutul cu cardul rămâne oprit până la testul complet.

## Starea integrărilor verificată la 19 octombrie 2026

- FGO este retras din fluxul activ. Istoricul facturilor și jurnalelor rămâne intact.
- Oblio are cheia configurată pentru DIGITAL ECOTECH SOLUTIONS S.R.L.; seria CM începe de la 0001. Verificarea API a contului, firmei, seriei și cotei de 0% a reușit la 19 octombrie, 02:56; nu s-a emis o factură de acceptanță. Numărul Registrului Comerțului corectat a fost confirmat prin e-mail de titular și verificat după reîncărcarea fișei firmei.
- Stripe are cheia și webhookul configurate pentru Cutiuța Magică, dar plata cu cardul rămâne dezactivată până la testul complet de checkout.
- Revolut Business este un cont bancar distinct. Fluxul GoCardless Revolut–Oblio este autorizat și Oblio afișează șase conturi, inclusiv contul RON al magazinului; titularul a cerut să nu modificăm conexiunile suplimentare. Nu descrie fluxul drept limitat la RON. API-ul Merchant nu este conectat. Oblio Nelimitat și SMS 2FA sunt active. Contul Merchant cere verificarea firmei înainte de emiterea unei chei.
- NETOPIA utilizează Payment API v2 cu pagină găzduită.
- SmartShip este configurat, dar cotațiile live rămân dezactivate: cererea de cost a întors codul furnizorului `91929`. Pentru comenzile eMAG, AWB-ul și curierii se tratează prin API-ul eMAG Marketplace, nu prin fluxul direct al magazinului.

## Model intern

Datele comerciale sunt separate în D1 astfel:

- `customers` reprezintă identitatea comercială; `review_accounts.customer_id` leagă autentificarea clientului de aceasta;
- `service_offerings` și `billing_prices` descriu servicii, produse și planuri unice sau recurente;
- `billing_customers` păstrează numai identificatori externi ai clientului la procesator;
- `customer_payment_methods` păstrează numai tokenul procesatorului și date mascate, niciodată PAN sau CVC;
- `payment_consents` păstrează dovada consimțământului pentru salvare, plăți în afara sesiunii și abonamente;
- `billing_subscriptions` și jurnalul imuabil `billing_subscription_events` păstrează starea locală reconciliată prin webhook;
- `provider_operations` asigură idempotentă și audit pentru orice apel extern;
- PDF-urile fiscale se arhivează privat în R2, cu metadate în D1.

## Reguli de activare

O integrare nu este considerată activă doar pentru că există o cheie. Activarea necesită, în ordine:

1. contract și cont verificate;
2. secrete configurate în Cloudflare sau în seiful criptat existent;
3. mediu corect (sandbox/producție);
4. webhook/IPN verificat criptografic;
5. test de acceptanță documentat pentru plată, revenire, anulare și reconciliere;
6. aprobare explicită înainte de activarea în checkout.

## Stripe

Documentație oficială:

- [SetupIntents](https://docs.stripe.com/api/setup_intents)
- [PaymentIntents și `setup_future_usage`](https://docs.stripe.com/api/payment_intents/create)
- [Payment methods](https://docs.stripe.com/api/payment_methods/attach)
- [Subscriptions](https://docs.stripe.com/billing/subscriptions/overview)

Pentru carduri salvate, implementarea trebuie să colecteze consimțământ explicit, să salveze numai ID-urile Stripe și datele mascate și să trateze plățile `off_session` care cer autentificare suplimentară. Existența cheilor nu activează checkoutul; confirmarea semnată și testul de acceptanță sunt necesare.

## Revolut Business și Revolut Pay

Documentație oficială:

- [Merchant API](https://developer.revolut.com/docs/api/merchant)
- [Conectarea Revolut Business la Oblio](https://help.revolut.com/en-RO/business/help/integrating-with-external-apps/using-the-oblio-integration/bank-feed/how-do-i-connect-my-revolut-business-account-with-oblio-oblio-bank-feed/)
- [Ce sincronizează integrarea Oblio](https://help.revolut.com/en-RO/business/help/integrating-with-external-apps/using-the-oblio-integration/bank-feed/how-does-the-oblio-integration-work-oblio-bank-feed/)
- [Metode de plată salvate](https://developer.revolut.com/docs/guides/merchant/optimise-checkout/save-payment-methods/charge-saved-payment-method)
- [Subscriptions API](https://developer.revolut.com/docs/guides/merchant/billing-subscriptions/api/get-started)

Pentru reconcilierea bancară, integrarea nativă Revolut–Oblio sincronizează tranzacții, nu facturi, cheltuieli sau plățile checkoutului. La 19 octombrie, planul Nelimitat, contul de administrator și SMS 2FA au fost verificate. După autorizarea GoCardless, Oblio a afișat șase conturi Revolut, deși intenția inițială era numai contul RON al magazinului. Titularul a refuzat modificarea integrărilor în acel moment; conexiunile suplimentare se păstrează până la o decizie nouă. Un token Business API temporar nu este o conexiune bancară durabilă; integrarea nativă nu cere cheia API a magazinului.

Revolut Pay necesită un cont Merchant aprobat, cheie Merchant și secret webhook separate. Comanda nu este considerată plătită pe baza revenirii în site. Starea finală vine din webhookul verificat și este reconciliată cu suma, moneda, mediul și ID-ul tentativei. Nu activa Revolut Pay înainte de un test complet documentat.

## Oblio

Documentație oficială:

- [API Oblio](https://www.oblio.eu/api/)
- [Documentație PDF](https://www.oblio.eu/download/api-oblio.pdf)

Autorizarea OAuth2 folosește emailul contului drept `client_id` și secretul API drept `client_secret`. Tokenul de acces este temporar. Emiterea se face prin `POST /api/docs/invoice`, cu `idempotencyKey`; produsele fizice și serviciile sunt diferențiate în payload. Conectorul nu emite nimic până când profilul juridic, CIF-ul, seria și secretul nu sunt configurate și aprobate.

## SmartShip și SAMEDAY eAWB

Documentație oficială:

- [SmartShip API](https://smartship.ro/api-docs)
- [Integrare API SmartShip](https://smartship.ro/integrari/api)
- [eMAG Marketplace API](https://marketplace-api.emag.ro/api-doc)

- [Condiții de transport Easybox](https://sameday.ro/restrictii-si-conditii-de-transport-in-easybox/)
- [Portalul SAMEDAY eAWB](https://eawb.sameday.ro/awb)
- [Urmărire colet SAMEDAY](https://sameday.ro/status-colet/)

Pe 15 decembrie, configurarea publică a magazinului indica Stripe, cotații de curier și Easybox active, tariful Easybox de 24 lei și transport gratuit de la 300 lei eligibili. Această verificare a citit configurarea magazinului. Tabelul descrie fluxul implementat local.

Metoda de plată și opțiunea de livrare sunt salvate separat pentru comenzile din magazin.

| Livrare | Plată | Emitere AWB | Ramburs |
| --- | --- | --- | --- |
| La adresă | Online, după confirmarea plății | SmartShip, pe curierul selectat | 0 lei |
| La adresă | La livrare | SmartShip, pe curierul selectat | Totalul restant din comandă |
| Easybox | Online, după confirmarea plății | Contul SAMEDAY eAWB, cu predare la locker și ridicare din lockerul salvat | 0 lei |
| Easybox | Cu cardul la ridicare, la lockerele compatibile | Contul SAMEDAY eAWB, pe același traseu | Totalul final din comandă |

Easybox utilizează catalogul de lockere din SmartShip ca sursă de date și tariful Easybox configurat în magazin. Pragul de gratuitate este cel comun magazinului și se aplică valorii eligibile a produselor. Oferta Easybox salvează furnizorul `sameday_eawb`, identificatorul lockerului și metoda de plată, iar o schimbare a oricăreia dintre alegeri cere o ofertă nouă. SmartShip continuă să gestioneze cotațiile și AWB-urile de curier la adresă.

În Admin → Comenzi, transmite expedierea din portalul eAWB al magazinului pe serviciul cu predare la locker și ridicare din lockerul ales de client. Folosește destinatarul și suma de ramburs afișate în comandă. După emitere, introdu AWB-ul și lockerul de predare în Comenzi. Acțiunea salvează și auditează o singură etichetă. După salvare, linkul securizat de urmărire afișează AWB-ul și trimite către pagina de status SAMEDAY. Confirmările de predare și livrare pentru aceste AWB-uri se consultă în portal până la conectarea unui API SAMEDAY autorizat. Înainte de utilizare se verifică dacă serviciul Locker2Locker este disponibil pe contractul eAWB al magazinului.

AWB-urile SmartShip istorice rămân în fluxul lor. Cererile SmartShip deja inițiate pot fi verificate înainte de orice emitere nouă. Pentru eMAG și Trendyol rămân valabile contractele și fluxurile marketplace.

## NETOPIA — plată găzduită

Documentație oficială:

- [Payment API](https://doc.netopia-payments.com/docs/payment-api/)
- [Payment API v2](https://doc.netopia-payments.com/docs/payment-api/v2.x/start/start-strc/)
- [SDK-uri oficiale](https://github.com/netopiapayments)

În Dashboard → Încasări cu cardul salvează cheia API, certificatul public pentru IPN și semnătura POS. Callback: /api/v1/webhooks/netopia. Verifică o tranzacție sandbox și configurează separat credențialele live. Confirmarea verifică semnătura IPN, corpul mesajului și statusul obținut de la procesator. Tokenizarea sau plățile recurente nu se activează până când funcționalitatea contractuală și schema exactă v2 sunt confirmate pentru contul comerciantului.
