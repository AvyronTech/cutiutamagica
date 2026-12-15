import { createFileRoute } from "@tanstack/react-router";
import { CheckoutPage } from "@/components/checkout/CheckoutPage";
import { seoHead } from "@/lib/seo-head";

export const Route = createFileRoute("/comanda")({
  component: CheckoutPage,
  head: () =>
    seoHead({
      title: "Comandă online | Cutiuța Magică",
      description:
        "Finalizează în siguranță comanda pentru cutiuțele muzicale alese și selectează metoda de livrare disponibilă în România.",
      path: "/comanda",
      image: "/partajare/comanda.jpg",
      imageAlt: "Cutiuță muzicală pregătită pentru comandă",
      robots: "noindex, nofollow",
    }),
});
