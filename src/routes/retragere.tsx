import { ReturnBenefit } from "@/components/workshop/ReturnBenefit";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ReturnForm } from "@/components/site/ReturnForm";
import { seoHead } from "@/lib/seo-head";
import "@/components/site/returns.css";

export const Route = createFileRoute("/retragere")({
  head: () =>
    seoHead({
      title: "Retur fără motiv în 14 zile | Cutiuța Magică",
      description:
        "Înregistrează online retragerea din contract pentru comanda ta Cutiuța Magică. Verifică datele și păstrează confirmarea de primire.",
      path: "/retragere",
      image: "/scenes/music-box-world.webp",
      imageAlt: "Detaliu al mecanismului unei cutiuțe muzicale",
    }),
  component: WithdrawalPage,
});

function WithdrawalPage() {
  return (
    <div className="withdrawal-page">
      <header className="return-scene">
        <div>
          <Link className="return-breadcrumb" to="/retur">
            ← Retur și garanție
          </Link>
          <h1>Retur fără motiv</h1>
          <p>
            Dacă te-ai răzgândit, ai 14 zile de la primirea cutiuței pentru a ne comunica decizia. E
            suficient să identifici comanda și să confirmi retragerea.
          </p>
        </div>
      </header>
      <div className="withdrawal-layout">
        <ReturnForm withdrawalOnly />
        <aside className="withdrawal-note">
          <h2>După confirmare</h2>
          <p>
            Primești un număr de înregistrare și poți descărca imediat confirmarea. Păstreaz-o
            împreună cu dovada de expediere.
          </p>
          <h3>Expedierea cutiuței</h3>
          <p>
            Trimite produsul în cel mult 14 zile de la notificare. Costul direct al returului îți
            revine, de regulă, ție.
          </p>
          <h3>Rambursarea</h3>
          <p>
            Restituim suma și costul livrării standard în cel mult 14 zile de la notificare. Putem
            aștepta primirea produsului sau a dovezii de expediere, în funcție de care ajunge prima.
          </p>
          <p>
            Pentru o cutiuță realizată după specificațiile tale se poate aplica excepția pentru
            produse personalizate.
          </p>
          <ReturnBenefit />
          <Link to="/retur">Condițiile complete de retur și garanție →</Link>
        </aside>
      </div>
    </div>
  );
}
