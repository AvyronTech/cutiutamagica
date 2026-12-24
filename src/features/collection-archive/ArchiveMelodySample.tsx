import { Music2 } from "lucide-react";
import { MelodySample } from "@/components/site/MelodySample";
import { storeText } from "@/i18n/storefront";
import {
  historicalBoxRecording,
  type ArchiveLanguage,
  type HistoricalBox,
  type VerifiedAudioEntry,
} from "./model";

export function ArchiveMelodySample({
  box,
  lang,
  verified,
}: {
  box: HistoricalBox;
  lang: ArchiveLanguage;
  verified: readonly VerifiedAudioEntry[];
}) {
  const { audio, title } = historicalBoxRecording(box, verified);
  return (
    <div className="archive-melody flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="inline-flex items-center gap-2 text-sm">
        <Music2 size={15} className="shrink-0" aria-hidden />
        <span>{storeText(title)}</span>
      </span>
      {audio ? (
        <MelodySample
          slug={box.id}
          melody={title}
          modelName={box.title[lang]}
          verifiedAudio={audio}
          placement="card-action"
          showTitle={false}
          trackCatalogPlay={false}
        />
      ) : (
        <span className="text-sm opacity-85">
          {lang === "en" ? "Recording currently unavailable" : "Audiție indisponibilă momentan"}
        </span>
      )}
    </div>
  );
}
