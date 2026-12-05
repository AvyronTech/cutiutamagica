import { ReturnBenefit } from "@/components/workshop/ReturnBenefit";
import { createFileRoute, Link } from "@tanstack/react-router";
import { seoHead } from "@/lib/seo-head";
import { ReturnForm } from "@/components/site/ReturnForm";
import "@/components/site/returns.css";

export const Route = createFileRoute("/retur")({
  component: ReturnsPage,
  head: () =>
    seoHead({
      title: "Retur și garanție | Cutiuța Magică",
      description:
        "Consultă politica de retur, garanția legală și formularul electronic pentru comenzile Cutiuța Magică.",
      path: "/retur",
      image: "/scenes/music-box-world.webp",
      imageAlt: "Cutiuța Magică — retur și garanție explicate clar",
    }),
});

function ReturnsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <header className="return-scene return-scene-policy">
        <div>
          <h1>Retur și garanție</h1>
          <p>
            Te-ai răzgândit sau cutiuța are nevoie de o reparație? Alege solicitarea potrivită
            pentru comanda ta.
          </p>
          <Link to="/retragere">Retrageți-vă din contract aici →</Link>
        </div>
      </header>
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[.9fr_1.1fr]">
        <section className="space-y-5">
          <Policy title="Retragere în 14 zile">
            Consumatorii pot comunica retragerea în 14 zile de la primirea produsului și îl trimit
            înapoi în cel mult 14 zile de la notificare. Costul direct al returului revine, de
            regulă, clientului.
          </Policy>
          <Policy title="Rambursare urmărită">
            Rambursarea se procesează conform legii, inclusiv costul livrării standard. Poate fi
            amânată până la recepția produsului sau furnizarea dovezii de expediere.
          </Policy>
          <Policy title="Produse personalizate">
            Produsele executate clar după specificațiile clientului pot intra în excepția legală.
            Nicio cerere nu este respinsă automat; eligibilitatea este analizată individual.
          </Policy>
          <ReturnBenefit />
          <Policy title="Garanția legală">
            Pentru consumatori se aplică garanția legală de conformitate de minimum doi ani.
            Repararea sau înlocuirea se finalizează într-un termen rezonabil, care nu poate depăși
            15 zile calendaristice de la informare, stabilit în scris.
          </Policy>
          <div className="rounded-lg border border-border bg-card p-4 text-xs leading-5 text-muted-foreground">
            DIGITAL ECOTECH SOLUTIONS S.R.L. · CUI 55055976 · neplătitor de TVA. Drepturile legale
            ale consumatorului prevalează asupra oricărei formulări operaționale de pe această
            pagină.
          </div>
        </section>

        <section>
          <Link to="/retragere" className="mb-3 inline-block underline">
            Pagina dedicată returului fără motiv
          </Link>
          <ReturnForm />
        </section>
      </div>
    </div>
  );
}
function Policy({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article>
      <h2 className="font-display text-2xl">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{children}</p>
    </article>
  );
}
