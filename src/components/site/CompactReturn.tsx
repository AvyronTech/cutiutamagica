import { useState } from "react";
import { ArrowRight, PackageOpen, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { useReturnDraft } from "@/lib/use-return-draft";
import { ReturnFormFields } from "./ReturnForm";
import "./returns.css";

export function CompactReturn() {
  const draft = useReturnDraft();
  const [open, setOpen] = useState(false);
  return (
    <section
      data-world="atelier"
      id="ajutor"
      className="landing-return-entry"
      aria-label="Retur și ajutor cu o comandă"
    >
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger asChild>
          <button type="button" className="return-trigger">
            <PackageOpen size={19} aria-hidden /> Formular de retur{" "}
            <ArrowRight size={16} aria-hidden />
          </button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="return-dialog-overlay" />
          <Dialog.Content
            className="return-dialog return-dialog-shared"
            aria-describedby={undefined}
          >
            <Dialog.Title className="sr-only">Retur și garanție</Dialog.Title>
            <Dialog.Close className="return-dialog-close" aria-label="Închide formularul de retur">
              <X size={19} aria-hidden />
            </Dialog.Close>
            <Link
              to="/retragere"
              className="scene-link return-policy-link"
              onClick={() => setOpen(false)}
            >
              Retrageți-vă din contract aici <ArrowRight size={14} aria-hidden />
            </Link>
            <ReturnFormFields draft={draft} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
