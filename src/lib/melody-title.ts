export const workshopFallingMechanismSlug = "atelier-falling-in-love";
export const workshopSunshineRefrainSlug = "atelier-sunshine-refrain";
export const workshopRoseMechanismSlug = "atelier-la-vie-en-rose";
export const workshopPreviewAudioPath = "/audio/la-vie-en-rose-atelier.m4a";

export function workshopMelodyTitle(slug: string, title: string) {
  return slug === "halloween" ? "Noapte de Halloween" : title;
}
