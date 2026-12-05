import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/retur")({
  beforeLoad: () => {
    throw redirect({ to: "/livrare", hash: "retur", statusCode: 301 });
  },
});
