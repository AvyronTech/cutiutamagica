import { Truck } from "lucide-react";
import fan from "./assets/carriers/fan.png";
import dpd from "./assets/carriers/dpd.png";
import cargus from "./assets/carriers/cargus.png";
import sameday from "./assets/carriers/sameday.png";
import easybox from "./assets/carriers/easybox.png";
import smartship from "./assets/carriers/smartship.png";

const marks = [
  { pattern: /easy[\s-]*box/i, image: easybox, name: "SAMEDAY Easybox" },
  { pattern: /sameday/i, image: sameday, name: "SAMEDAY" },
  { pattern: /(?:^|\W)(?:fan(?:\s*courier)?|fanex)(?:$|\W)/i, image: fan, name: "FAN Courier" },
  { pattern: /cargus/i, image: cargus, name: "Cargus" },
  { pattern: /\bdpd\b/i, image: dpd, name: "DPD" },
  { pattern: /smartship/i, image: smartship, name: "SmartShip" },
];

export function carrierBrand(name: string) {
  return marks.find(({ pattern }) => pattern.test(name));
}

export function CarrierMark({ name }: { name: string }) {
  const logo = carrierBrand(name);
  return (
    <span
      aria-hidden="true"
      className={`grid h-9 w-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-white/10 ${logo ? "bg-white" : "bg-white/5 text-slate-400"}`}
    >
      {logo ? (
        <img
          src={logo.image}
          width="52"
          height="32"
          alt=""
          className="h-8 w-[52px] object-contain"
          loading="lazy"
          decoding="async"
        />
      ) : (
        <Truck className="size-4" />
      )}
    </span>
  );
}
