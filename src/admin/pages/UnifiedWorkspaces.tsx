import { lazy } from "react";
import { Barcode, Boxes, ClipboardList, MessageCircle, QrCode, Send, Users } from "lucide-react";
import { type WorkspaceSearch } from "@/lib/admin-workspaces";
import { Workspace } from "@/admin/Workspace";

const Identification = lazy(() => import("./ProductIdentification"));
const OrdersQR = lazy(() => import("./QRGenerator"));
const NativeSocialPanel = lazy(() => import("./NativeSocialPanel"));
const Social = lazy(() => import("./SocialNetworks"));
const Marketing = lazy(() => import("./MarketingCenter"));
const SupplyPanel = lazy(() => import("./SupplyPanel"));
const Inventory = lazy(() => import("./Inventory"));

type Props<K extends "identification" | "social" | "inventory"> = {
  search: WorkspaceSearch<K>;
  onChange: (search: WorkspaceSearch<K>) => void;
};

export function IdentificationWorkspace({ search, onChange }: Props<"identification">) {
  const active = search.tab ?? "products";
  return (
    <Workspace
      title="Identificare, etichetare și coduri QR"
      description="Coduri permanente, SKU-uri, etichete și trasabilitate într-un singur registru."
      active={active}
      onSelect={(tab) => onChange({ ...search, tab: tab as typeof active })}
      tabs={[
        {
          id: "products",
          label: "Registru și etichete",
          description: "Cod intern · SKU · referință externă",
          icon: Barcode,
          content: (
            <Identification
              embedded
              selectedProductId={search.product ?? null}
              onProductChange={(product) => onChange({ ...search, product })}
            />
          ),
        },
        {
          id: "orders",
          label: "QR comenzi",
          description: "Identificare internă · export · imprimare",
          icon: QrCode,
          content: (
            <OrdersQR
              embedded
              requestedOrder={search.order}
              onOrderChange={(order) => onChange({ ...search, order })}
            />
          ),
        },
      ]}
    />
  );
}

export function SocialWorkspace({ search, onChange }: Props<"social">) {
  const active = search.tab ?? "accounts";
  return (
    <Workspace
      title="Rețele sociale și postări"
      description="Aceleași conturi oficiale, de la rezultate și planificare la ciorne, aprobare și urmărirea publicării."
      active={active}
      onSelect={(tab) => onChange({ ...search, tab: tab as typeof active })}
      tabs={[
        {
          id: "accounts",
          label: "Conturi și rezultate",
          description: "Identitate · API direct · Metricool",
          icon: Users,
          content: <Social embedded />,
        },
        {
          id: "posts",
          label: "Postări și aprobări",
          description: "Ciornă → verificare → publicare",
          icon: Send,
          content: (
            <>
              <NativeSocialPanel mode="calendar" />
              <Marketing section="content" embedded accountId={search.account} />
            </>
          ),
        },
        {
          id: "relationships",
          label: "Relații și propuneri",
          description: "Analiză și decizii pentru conturi",
          icon: MessageCircle,
          content: <Marketing section="social" embedded />,
        },
      ]}
    />
  );
}

export function InventoryWorkspace({ search, onChange }: Props<"inventory">) {
  const active = search.tab ?? "stock";
  return (
    <Workspace
      title="Stocuri și aprovizionare"
      description="Verifică stocurile, compară ofertele furnizorilor și organizează transportul din China."
      active={active}
      onSelect={(tab) => onChange({ ...search, tab: tab as typeof active })}
      tabs={[
        {
          id: "stock",
          label: "Stocuri și depozite",
          description: "Disponibilitate · ajustări interne",
          icon: Boxes,
          content: (
            <Inventory
              embedded
              selectedProductId={search.product ?? null}
              onProductChange={(product) => onChange({ ...search, product: product ?? undefined })}
              onSupply={(product) => onChange({ ...search, product, tab: "supply" })}
            />
          ),
        },
        {
          id: "supply",
          label: "Furnizori și aprovizionare",
          description: "Oferte · contacte · transport",
          icon: ClipboardList,
          content: <SupplyPanel search={search} onChange={onChange} />,
        },
      ]}
    />
  );
}
