import { officialSocial, type NativeChannel } from "./native-social-contracts";

export type SocialCredential = "threads_social" | "meta_social" | "meta_social_app";
export function missingSocialCredential(
  channel: NativeChannel,
  configured: ReadonlySet<string>,
): SocialCredential | null {
  const required: SocialCredential[] =
    channel === "threads" ? ["threads_social"] : ["meta_social", "meta_social_app"];
  return required.find((provider) => !configured.has(provider)) ?? null;
}
const messages: Record<string, string> = {
  token_missing: "Lipsește autorizarea contului. Configurează accesul în seiful magazinului.",
  app_token_missing: "Lipsește autorizarea aplicației Meta pentru verificarea permisiunilor.",
  token_expired: "Autorizarea a expirat. Reînnoiește accesul și verifică din nou contul.",
  wrong_account: "Cont diferit de cel oficial. Verifică profilul selectat la autorizare.",
  invalid_provider_id: "Platforma nu a confirmat identificatorul contului.",
  account_scope_mismatch: "Accesul acordat nu acoperă contul oficial.",
  publishing_permissions_missing:
    "Autorizarea nu acoperă permisiunile cerute. Verifică drepturile aplicației.",
  provider_190: "Autorizarea a expirat sau a fost revocată. Reconectează contul.",
  provider_connection_interrupted: "Conexiune întreruptă. Reîncearcă verificarea.",
  provider_response_unreadable: "Răspuns incomplet de la platformă. Reîncearcă verificarea.",
  calendar_sync_failed: "Importul calendarului a eșuat. Verifică accesul și reîncearcă.",
};
export function socialMessage(code?: string | null) {
  return code && Object.hasOwn(messages, code)
    ? messages[code]
    : "Verificarea a eșuat. Verifică identitatea și accesul înainte de a reîncerca.";
}

type Account = {
  id: string;
  status: string;
  verifiedAt: string | null;
  expiresAt: string | null;
  externalId: string | null;
  errorCode: string | null;
};
export function socialConnection(
  channel: NativeChannel,
  account: Account | undefined,
  missing: SocialCredential | null,
  now = Date.now(),
) {
  const official = officialSocial[channel];
  const expired = account?.expiresAt != null && !(Date.parse(account.expiresAt) > now);
  const mismatch =
    account &&
    (account.id !== official.accountId ||
      (account.externalId && official.remoteId && account.externalId !== official.remoteId));
  const error = missing
    ? missing === "meta_social_app"
      ? "app_token_missing"
      : "token_missing"
    : mismatch
      ? "wrong_account"
      : expired
        ? "token_expired"
        : account?.errorCode;
  const ready = !!(
    account?.status === "active" &&
    account.verifiedAt &&
    account.externalId &&
    !error
  );
  return {
    ready,
    title: missing
      ? "De conectat"
      : expired
        ? "Acces expirat"
        : ready
          ? "Acces verificat"
          : error
            ? "Necesită atenție"
            : "De verificat",
    detail:
      missing === "threads_social"
        ? "Lipsește autorizarea Threads pentru @cutiutamagicaofficial."
        : missing === "meta_social"
          ? "Autorizează pagina Facebook Cutiuța Magică pentru Facebook și Instagram."
          : error
            ? socialMessage(error)
            : ready
              ? ""
              : "Verifică identitatea și permisiunile înainte de import.",
  };
}
