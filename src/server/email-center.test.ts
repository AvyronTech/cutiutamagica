import { resendUsageResponse } from "./services/email-monitoring";
import { describe, expect, it } from "vitest";
import { emailSettingsSchema } from "@/lib/email-contracts";
import {
  assertTemplateVariables,
  emailTextToHtml,
  renderEmailTemplate,
} from "./services/email-center";
import { EmailQuotaDeferred, mayFallbackFromCloudflare } from "./integrations/resend";

describe("email center", () => {
  it("accepts only branded sender addresses", () => {
    expect(
      emailSettingsSchema.parse({ ordersFromEmail: "comenzi@cutiutamagica.eu" }).ordersFromEmail,
    ).toBe("comenzi@cutiutamagica.eu");
    expect(() => emailSettingsSchema.parse({ ordersFromEmail: "attacker@example.com" })).toThrow();
  });

  it("renders known variables and rejects unknown ones", () => {
    assertTemplateVariables(
      "order_confirmation",
      "Comanda {{order_number}}",
      "Bună, {{customer_name}}. Total: {{total}}",
    );
    expect(() =>
      assertTemplateVariables("order_confirmation", "Salut", "{{customer_password}}"),
    ).toThrow("Variabile nepermise");
    expect(
      renderEmailTemplate(
        {
          subjectTemplate: "Comanda {{order_number}}",
          textTemplate: "Bună, {{customer_name}}.",
        },
        { order_number: "CM-42", customer_name: "Ana" },
      ),
    ).toEqual({ subject: "Comanda CM-42", text: "Bună, Ana." });
  });

  it("escapes administrator-controlled template content before creating HTML", () => {
    const html = emailTextToHtml("Salut <script>alert(1)</script>\n\nCutiuța Magică");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
  });

  it("preserves the provider's email windows and defers until UTC rollover", () => {
    const daily = { used: 88, limit: 100, resets_at: "2026-12-16T00:00:00.000Z" };
    const monthly = { used: 1000, limit: 3000, resets_at: "2027-01-01T00:00:00.000Z" };
    expect(resendUsageResponse.parse({ emails: { daily, monthly } }).emails).toEqual({
      daily,
      monthly,
    });
    expect(
      resendUsageResponse.safeParse({ emails: { daily: { ...daily, used: -1 }, monthly } }).success,
    ).toBe(false);
    const now = new Date("2026-12-15T10:00:00Z");
    expect(new EmailQuotaDeferred("daily", now).retryAt).toBe("2026-12-16T00:05:00.000Z");
    expect(new EmailQuotaDeferred("monthly", now).retryAt).toBe("2027-01-01T00:05:00.000Z");
  });

  it("permits provider fallback only after a definitive recipient rejection", () => {
    expect(mayFallbackFromCloudflare({ code: "E_RECIPIENT_NOT_ALLOWED" })).toBe(true);
    expect(mayFallbackFromCloudflare({ code: "PROVIDER_TIMEOUT" })).toBe(false);
    expect(mayFallbackFromCloudflare(new Error("Network error"))).toBe(false);
  });
});
