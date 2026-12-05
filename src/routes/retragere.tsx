import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/retragere")({
  beforeLoad: () => {
    throw redirect({ to: "/livrare", hash: "formular-retur", statusCode: 301 });
  },
});
