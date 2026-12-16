import { canShareProduct, nativeProductShare } from "@/lib/native-product-share";
import { googleShopEvent } from "@/lib/google-analytics";
import { storeText, isEnglishStore } from "@/i18n/storefront";
import { storefrontRequest } from "@/lib/storefront-request";
import { useState, useEffect } from "react";
import { Check, Copy, Facebook, Mail, MessageCircle, Send, Share2, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { productCanonicalUrl, productShareMessage, productShareTargets } from "@/lib/product-share";
import { useQueryClient } from "@tanstack/react-query";
import type { Reviewer } from "@/lib/reviews";

type ProductShareProps = {
  id: string;
  name: string;
  tagline: string;
};

const iconByChannel: Record<
  string,
  React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
  whatsapp: MessageCircle,
  telegram: Send,
  email: Mail,
  sms: Smartphone,
  facebook: Facebook,
};

function ChannelIcon({ channel }: { channel: string }) {
  const Icon = iconByChannel[channel];
  return Icon ? <Icon className="product-share__channel-icon" aria-hidden /> : null;
}

export function ProductShare({ id, name, tagline }: ProductShareProps) {
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [nativeAvailable, setNativeAvailable] = useState(false);
  const [sharing, setSharing] = useState(false);
  const english = isEnglishStore();
  const url = productCanonicalUrl(id, english);
  const message = productShareMessage(storeText(name), storeText(tagline), english);
  const targets = productShareTargets({
    id,
    name: storeText(name),
    tagline: storeText(tagline),
    english,
  });
  useEffect(() => {
    setNativeAvailable(canShareProduct({ title: name, text: message, url }));
  }, [name, message, url]);
  function track(
    action:
      "share_panel_open" | "share_intent" | "share" | "share_cancel" | "share_error" | "copy_link",
    method: string,
  ) {
    googleShopEvent(action, { method, content_type: "product", item_id: id });
  }

  async function recordRewardShare(channel: string) {
    if (channel !== "native" && channel !== "facebook") return;
    const accountId = queryClient.getQueryData<Reviewer>(["reviewer"])?.id;
    try {
      const response = await storefrontRequest("/api/v1/customer/rewards/share", {
        method: "POST",
        credentials: "same-origin",
        keepalive: true,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ channel, productId: id, actionId: crypto.randomUUID() }),
      });
      if (!response.ok) return;
      const payload = (await response.json()) as {
        data?: { awarded?: boolean; stars?: number; limitReached?: boolean };
      };
      if (payload.data?.awarded) {
        if (accountId)
          void queryClient.invalidateQueries({ queryKey: ["customer", accountId, "magic-center"] });
        toast.success(`+${payload.data.stars} Magic Star ✦`, {
          description: "Povestea a fost adăugată în jurnalul contului tău.",
          duration: 2600,
        });
      }
    } catch {
      // Distribuirea rămâne funcțională chiar dacă jurnalul de fidelitate nu răspunde.
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      track("copy_link", "clipboard");
      toast.success("Linkul cutiuței a fost copiat.", { duration: 2200 });
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      toast.error("Linkul nu a putut fi copiat automat.", {
        description: "Îl poți copia din bara de adresă.",
        duration: 3000,
      });
    }
  }

  async function shareNative() {
    if (sharing) return;
    setSharing(true);
    // Web Share is invoked before any network request, inside the original user gesture.
    const operation = nativeProductShare({ title: storeText(name), text: message, url });
    track("share_intent", "native");
    const result = await operation;
    setSharing(false);
    if (result === "shared") {
      track("share", "native");
      void recordRewardShare("native");
    } else if (result === "cancelled") track("share_cancel", "native");
    else {
      track("share_error", "native");
      toast.error(storeText("Distribuirea nu a pornit. Poți folosi Copiază linkul."));
    }
  }

  return (
    <details
      className="product-share"
      aria-labelledby={`share-${id}`}
      onToggle={(event) => {
        if (event.currentTarget.open) track("share_panel_open", "panel");
      }}
    >
      <summary className="product-share__heading">
        <span className="product-share__emblem" aria-hidden>
          <Share2 />
        </span>
        <strong id={`share-${id}`}>{storeText("Trimite povestea mai departe")}</strong>
      </summary>

      <div className="product-share__channels" aria-label={storeText("Canale de distribuire")}>
        {nativeAvailable && (
          <button
            type="button"
            onClick={shareNative}
            disabled={sharing}
            className="product-share__native"
            aria-label={storeText("Magic Share — distribuie din meniul dispozitivului")}
          >
            <Share2 aria-hidden />
            <span>{sharing ? storeText("Se deschide…") : "Magic Share"}</span>
          </button>
        )}
        {targets.map((target) => {
          const isAppLink = target.id === "email" || target.id === "sms";
          return (
            <a
              key={target.id}
              href={target.href}
              target={isAppLink ? undefined : "_blank"}
              rel={isAppLink ? undefined : "nofollow noopener noreferrer"}
              className="product-share__channel"
              data-channel={target.id}
              onClick={() => {
                track("share_intent", target.id);
                if (target.group === "retele") void recordRewardShare(target.id);
              }}
            >
              <ChannelIcon channel={target.id} />
              <span>{storeText(target.label)}</span>
            </a>
          );
        })}
      </div>
      <p className="product-share__hint">
        {storeText(
          nativeAvailable
            ? "Magic Share deschide aplicațiile disponibile pe dispozitivul tău. Tu alegi unde trimiți povestea."
            : "Alege o aplicație sau copiază linkul și trimite-l cuiva drag.",
        )}
      </p>
      <div className="product-share__footer">
        <button
          type="button"
          onClick={copyLink}
          className="product-share__copy"
          aria-label={storeText(copied ? "Link copiat" : "Copiază linkul produsului")}
        >
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          <span>{storeText(copied ? "Link copiat" : "Copiază linkul")}</span>
        </button>
      </div>
    </details>
  );
}
