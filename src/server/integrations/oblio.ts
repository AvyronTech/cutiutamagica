import {
  fetchWithTimeout,
  ProviderError,
  readProviderJson,
  requiredSecret,
  type CommerceEnv,
} from "@/server/integrations/provider-runtime";
import { credential } from "@/server/services/growth-settings";

const OBLIO_API = "https://www.oblio.eu/api";

export function oblioIssueDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Bucharest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: "year" | "month" | "day") =>
    parts.find((value) => value.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export interface OblioInvoiceInput {
  orderId: string;
  accountEmail: string;
  taxId: string;
  series: string;
  expectedNextNumber: number;
  deliveredAt?: string;
  dispatchNotice?: { series: string; number: string };
  currency: string;
  customer: {
    name: string;
    email?: string | null;
    phone: string;
    country: string;
    county?: string | null;
    city: string;
    address: string;
    companyTaxId?: string | null;
  };
  lines: Array<{
    name: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    vatRate: number;
    itemType: "product" | "service";
  }>;
}

export interface OblioInvoiceResult {
  number: string;
  series: string;
  pdfUrl: string | null;
}

export interface OblioCollectionInput {
  accountEmail: string;
  taxId: string;
  series: string;
  number: string;
  reference: string;
  amountBani: number;
  capturedAt: string;
  collectionType?: "Card" | "Ramburs";
}

type OblioCollection = { type?: string; number?: string; value?: number | string };
type OblioDocumentResponse = {
  status?: number;
  statusMessage?: string;
  data?: { seriesName?: string; number?: string | number; collects?: OblioCollection[] };
};

/** Read Oblio before writing so a lost response cannot create a second collection. */
export async function collectOblioCardPayment(
  env: CommerceEnv,
  input: OblioCollectionInput,
): Promise<"already_collected" | "collected"> {
  const token = await accessToken(env, input.accountEmail);
  const query = new URLSearchParams({
    cif: input.taxId,
    seriesName: input.series,
    number: input.number,
  });
  const url = `${OBLIO_API}/docs/invoice?${query}`;
  const read = async () => {
    const response = await fetchWithTimeout(url, {
      method: "GET",
      headers: { authorization: `Bearer ${token}`, accept: "application/json" },
    });
    const result = (await readProviderJson(response).catch(
      () => null,
    )) as OblioDocumentResponse | null;
    if (
      !response.ok ||
      result?.status !== 200 ||
      result.data?.seriesName !== input.series ||
      String(result.data?.number ?? "") !== input.number
    )
      throw new ProviderError(
        result?.statusMessage || "Factura nu a putut fi verificată în Oblio.",
        "OBLIO_INVOICE_UNVERIFIED",
        409,
      );
    return result.data.collects ?? [];
  };
  const matches = (collection: OblioCollection) =>
    collection.type === (input.collectionType ?? "Card") &&
    collection.number === input.reference &&
    Math.round(Number(collection.value) * 100) === input.amountBani;
  const current = await read();
  if (current.some(matches)) return "already_collected";
  if (current.length > 0)
    throw new ProviderError(
      "Factura are deja o încasare diferită în Oblio; verifică manual înainte de sincronizare.",
      "OBLIO_COLLECTION_CONFLICT",
      409,
    );
  const body = new URLSearchParams({
    cif: input.taxId,
    seriesName: input.series,
    number: input.number,
    "collect[type]": input.collectionType ?? "Card",
    "collect[documentNumber]": input.reference,
    "collect[value]": (input.amountBani / 100).toFixed(2),
    "collect[issueDate]": oblioIssueDate(new Date(input.capturedAt)),
  });
  const response = await fetchWithTimeout(`${OBLIO_API}/docs/invoice/collect`, {
    method: "PUT",
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/json",
      "content-type": "application/x-www-form-urlencoded;charset=UTF-8",
    },
    body,
  });
  const result = (await readProviderJson(response).catch(
    () => null,
  )) as OblioDocumentResponse | null;
  if (!response.ok || result?.status !== 200)
    throw new ProviderError(
      result?.statusMessage || "Încasarea nu a fost confirmată de Oblio.",
      "OBLIO_COLLECTION_UNVERIFIED",
      response.status >= 500 ? 502 : 409,
      response.status >= 500,
    );
  const verified = await read();
  if (!verified.some(matches))
    throw new ProviderError(
      "Încasarea nu apare încă în factura Oblio; verifică manual înainte de reluare.",
      "OBLIO_COLLECTION_UNVERIFIED",
      409,
    );
  return "collected";
}

type OblioTokenResponse = {
  access_token?: string;
  token_type?: string;
  expires_in?: string | number;
  statusMessage?: string;
};

type OblioInvoiceResponse = {
  status?: number;
  statusMessage?: string;
  data?: { seriesName?: string; number?: string | number; link?: string };
};

type OblioNomenclatureResponse<T> = {
  status?: number;
  statusMessage?: string;
  data?: T[];
};

async function nomenclature<T>(token: string, path: string): Promise<T[]> {
  const response = await fetchWithTimeout(`${OBLIO_API}/nomenclature/${path}`, {
    method: "GET",
    headers: { authorization: `Bearer ${token}`, accept: "application/json" },
  });
  const result = (await readProviderJson(response).catch(
    () => null,
  )) as OblioNomenclatureResponse<T> | null;
  if (!response.ok || result?.status !== 200 || !Array.isArray(result.data))
    throw new ProviderError(
      result?.statusMessage || "Nu am putut verifica datele contului Oblio.",
      "OBLIO_SETUP_UNVERIFIED",
      response.status >= 500 ? 502 : 409,
      response.status >= 500,
    );
  return result.data;
}

async function accessToken(env: CommerceEnv, accountEmail: string): Promise<string> {
  const secret = requiredSecret(
    (await credential(env, "oblio")) ?? undefined,
    "OBLIO_CLIENT_SECRET",
  );
  const body = new URLSearchParams({ client_id: accountEmail, client_secret: secret });
  const response = await fetchWithTimeout(
    `${OBLIO_API}/authorize/token`,
    {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/x-www-form-urlencoded;charset=UTF-8",
      },
      body,
    },
    15_000,
  );
  const result = (await readProviderJson(response).catch(() => null)) as OblioTokenResponse | null;
  if (!response.ok || !result?.access_token) {
    throw new ProviderError(
      result?.statusMessage || `Oblio a refuzat autorizarea (HTTP ${response.status}).`,
      "OBLIO_AUTH_FAILED",
      response.status >= 500 ? 502 : 409,
      response.status >= 500,
    );
  }
  return result.access_token;
}

async function verifyOblioNomenclature(
  token: string,
  input: { taxId: string; series: string; expectedNextNumber?: number },
  documentType: "Factura" | "Aviz" = "Factura",
): Promise<string> {
  const cif = input.taxId.replace(/^RO/i, "").replace(/\D/g, "");
  const companies = await nomenclature<{ cif?: string }>(token, "companies");
  if (
    !cif ||
    !companies.some((company) => company.cif?.replace(/^RO/i, "").replace(/\D/g, "") === cif)
  )
    throw new ProviderError(
      "Contul Oblio conectat nu conține firma Cutiuța Magică din profilul juridic.",
      "OBLIO_COMPANY_MISMATCH",
      409,
    );
  const query = new URLSearchParams({ cif: input.taxId });
  const series = await nomenclature<{
    type?: string;
    name?: string;
    start?: string | number;
    next?: string | number;
  }>(token, `series?${query}`);
  const invoiceSeries = series.find(
    (item) => item.type === documentType && item.name === input.series,
  );
  if (
    !invoiceSeries ||
    Number(invoiceSeries.start) !== 1 ||
    !Number.isSafeInteger(Number(invoiceSeries.next)) ||
    Number(invoiceSeries.next) < 1 ||
    (input.expectedNextNumber !== undefined &&
      Number(invoiceSeries.next) !== input.expectedNextNumber)
  )
    throw new ProviderError(
      "Seria Oblio trebuie să înceapă cu 0001, iar următorul număr să corespundă registrului magazinului.",
      "OBLIO_SERIES_MISMATCH",
      409,
    );
  const vatRates = await nomenclature<{ name?: string; percent?: number | string }>(
    token,
    `vat_rates?${query}`,
  );
  const nonVatRate = vatRates.find(
    (rate) => Number(rate.percent) === 0 && /neplătitor|neplatitor/i.test(rate.name ?? ""),
  );
  if (!nonVatRate?.name)
    throw new ProviderError(
      "Cota pentru neplătitor de TVA nu este configurată în Oblio.",
      "OBLIO_NON_VAT_RATE_MISSING",
      409,
    );
  return nonVatRate.name;
}

export async function verifyOblioSetup(
  env: CommerceEnv,
  input: { accountEmail: string; taxId: string; series: string; expectedNextNumber: number },
): Promise<void> {
  const token = await accessToken(env, input.accountEmail);
  await verifyOblioNomenclature(token, input);
}

export async function emitOblioInvoice(
  env: CommerceEnv,
  input: OblioInvoiceInput,
): Promise<OblioInvoiceResult> {
  const token = await accessToken(env, input.accountEmail);
  if (input.lines.some((line) => line.vatRate !== 0))
    throw new ProviderError(
      "Regimul neplătitor de TVA cere linii fără TVA colectată.",
      "OBLIO_VAT_MISMATCH",
      409,
    );
  const nonVatRateName = await verifyOblioNomenclature(token, input);
  const today = oblioIssueDate();
  const payload = {
    cif: input.taxId,
    client: {
      cif: input.customer.companyTaxId || "",
      name: input.customer.name,
      address: input.customer.address,
      state: input.customer.county || "",
      city: input.customer.city,
      country: input.customer.country || "RO",
      email: input.customer.email || "",
      phone: input.customer.phone,
      vatPayer: false,
    },
    issueDate: today,
    ...(input.deliveredAt ? { deliveryDate: oblioIssueDate(new Date(input.deliveredAt)) } : {}),
    seriesName: input.series,
    ...(input.dispatchNotice
      ? {
          // BT-16 keeps the dispatch reference on the complete order invoice.
          // referenceDocument conversion rejects explicit products and would
          // otherwise omit shipping/services absent from the goods-only notice.
          noticeNumber: `${input.dispatchNotice.series} ${input.dispatchNotice.number}`,
        }
      : {}),
    orderNumber: input.orderId,
    language: "RO",
    precision: 2,
    currency: input.currency,
    useStock: 0,
    spvExtern: 1,
    idempotencyKey: `cutiuta-magica/${input.orderId}/invoice-v1`,
    internalNote: `Comanda ${input.orderId}`,
    products: input.lines.map((line) => ({
      name: line.name,
      code: line.sku,
      price: Number(line.unitPrice.toFixed(2)),
      measuringUnit: line.itemType === "service" ? "serv" : "buc",
      vatName: nonVatRateName,
      vatPercentage: 0,
      vatIncluded: 1,
      quantity: line.quantity,
      productType: line.itemType === "service" ? "Serviciu" : "Marfa",
    })),
  };
  const response = await fetchWithTimeout(
    `${OBLIO_API}/docs/invoice`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/json",
        "content-type": "application/json;charset=UTF-8",
      },
      body: JSON.stringify(payload),
    },
    15_000,
  );
  const result = (await readProviderJson(response).catch(
    () => null,
  )) as OblioInvoiceResponse | null;
  if (
    !response.ok ||
    result?.status !== 200 ||
    !result.data?.seriesName ||
    result.data.number == null ||
    result.data.seriesName !== input.series ||
    !/^\d{1,12}$/.test(String(result.data.number))
  ) {
    throw new ProviderError(
      result?.statusMessage || `Oblio a răspuns cu HTTP ${response.status}.`,
      "OBLIO_INVOICE_FAILED",
      response.status >= 500 ? 502 : 409,
      response.status >= 500,
    );
  }
  return {
    number: String(result.data.number),
    series: result.data.seriesName,
    pdfUrl: result.data.link ?? null,
  };
}

export type OblioNoticeInput = Omit<
  OblioInvoiceInput,
  "expectedNextNumber" | "deliveredAt" | "dispatchNotice"
> & {
  orderNumber: string;
  destination: string;
  awb: string;
};

export async function emitOblioNotice(
  env: CommerceEnv,
  input: OblioNoticeInput,
): Promise<OblioInvoiceResult> {
  if (
    input.series !== "CMAV" ||
    !input.lines.length ||
    input.lines.some((line) => line.vatRate !== 0 || line.itemType !== "product")
  )
    throw new ProviderError("Verifică seria și marfa avizului.", "OBLIO_NOTICE_INVALID", 409);
  const token = await accessToken(env, input.accountEmail);
  const vatName = await verifyOblioNomenclature(token, input, "Aviz");
  const response = await fetchWithTimeout(
    `${OBLIO_API}/docs/notice`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/json",
        "content-type": "application/json;charset=UTF-8",
      },
      body: JSON.stringify({
        cif: input.taxId,
        client: {
          cif: input.customer.companyTaxId || "",
          name: input.customer.name,
          address: input.customer.address,
          state: input.customer.county || "",
          city: input.customer.city,
          country: input.customer.country || "RO",
          email: input.customer.email || "",
          phone: input.customer.phone,
          vatPayer: false,
        },
        seriesName: input.series,
        currency: input.currency,
        language: "RO",
        precision: 2,
        issueDate: oblioIssueDate(),
        orderNumber: input.orderNumber,
        useStock: 0,
        internalNote: `Comanda ${input.orderNumber} (${input.orderId})`,
        mentions: `Cutiuța Magică · cutiutamagica.eu · contact@cutiutamagica.eu. Marfă expediată la ${input.destination}. AWB ${input.awb}. Facturare după livrare.`,
        products: input.lines.map((line) => ({
          name: line.name,
          code: line.sku,
          price: line.unitPrice,
          measuringUnit: "buc",
          vatName,
          vatPercentage: 0,
          vatIncluded: 1,
          quantity: line.quantity,
          productType: "Marfa",
        })),
      }),
    },
    15_000,
  );
  const result = (await readProviderJson(response).catch(
    () => null,
  )) as OblioInvoiceResponse | null;
  if (
    !response.ok ||
    result?.status !== 200 ||
    result.data?.seriesName !== input.series ||
    !/^\d{1,12}$/.test(String(result.data.number ?? ""))
  )
    throw new ProviderError(
      "Emiterea avizului necesită verificare în Oblio.",
      "OBLIO_NOTICE_UNVERIFIED",
      409,
    );
  return {
    series: input.series,
    number: String(result.data.number),
    pdfUrl: result.data.link ?? null,
  };
}

export async function readOblioInvoiceLink(
  env: CommerceEnv,
  input: Pick<OblioCollectionInput, "accountEmail" | "taxId" | "series" | "number">,
  document: "invoice" | "notice" = "invoice",
): Promise<string> {
  const token = await accessToken(env, input.accountEmail);
  const params = new URLSearchParams({
    cif: input.taxId,
    seriesName: input.series,
    number: input.number,
  });
  const response = await fetchWithTimeout(`${OBLIO_API}/docs/${document}?${params}`, {
    redirect: "manual",
    headers: { authorization: `Bearer ${token}`, accept: "application/json" },
  });
  const result = (await readProviderJson(response)) as OblioInvoiceResponse;
  if (
    !response.ok ||
    result.status !== 200 ||
    result.data?.seriesName !== input.series ||
    String(result.data.number) !== input.number ||
    !result.data.link
  )
    throw new ProviderError(
      "Oblio nu a confirmat PDF-ul facturii cerute.",
      "OBLIO_INVOICE_UNVERIFIED",
      409,
    );
  return result.data.link;
}

/** Read the real status of the exact fiscal document without submitting it again. */
export async function readOblioSpvStatus(
  env: CommerceEnv,
  input: Pick<OblioCollectionInput, "accountEmail" | "taxId" | "series" | "number">,
): Promise<number> {
  const token = await accessToken(env, input.accountEmail);
  const query = new URLSearchParams({
    cif: input.taxId,
    seriesName: input.series,
    number: input.number,
    withEinvoiceStatus: "1",
  });
  const response = await fetchWithTimeout(`${OBLIO_API}/docs/invoice/list?${query}`, {
    headers: { authorization: `Bearer ${token}`, accept: "application/json" },
  });
  const result = (await readProviderJson(response)) as {
    status?: number;
    data?: Array<{
      seriesName?: string;
      number?: string | number;
      einvoiceStatus?: { code?: number | string };
    }>;
  };
  const matches = Array.isArray(result.data)
    ? result.data.filter(
        (row) => row.seriesName === input.series && String(row.number) === input.number,
      )
    : [];
  const rawCode = matches[0]?.einvoiceStatus?.code;
  const code = rawCode == null || rawCode === "" ? NaN : Number(rawCode);
  if (
    !response.ok ||
    result.status !== 200 ||
    matches.length !== 1 ||
    ![-1, 0, 1, 2].includes(code)
  )
    throw new ProviderError("Status SPV neverificat.", "OBLIO_SPV_UNVERIFIED", 502);
  return code;
}
