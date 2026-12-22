import { describe, it, expect } from "vitest";
import { requiresEmagTransportReview } from "./services/marketplace-invoices";
import { orderAttachments } from "../../scripts/lib/emag-attachments.mjs";

describe("eMAG document ownership", () => {
  it("flattens the confirmed live grouped format without treating type 13 as a seller invoice", () => {
    expect(
      orderAttachments(
        [{ order_mkt_id: 42, order_type: 3, attachments: [{ type: 13, id: 8 }] }],
        42,
      ),
    ).toEqual([{ type: 13, id: 8, order_id: 42 }]);
  });
  it("requires transport reconciliation when the platform has issued a separate invoice", () => {
    expect(requiresEmagTransportReview(1299, [{ type: 13 }])).toBe(true);
    expect(requiresEmagTransportReview(0, [{ type: 13 }])).toBe(false);
    expect(requiresEmagTransportReview(1299, [])).toBe(false);
  });
  it("excludes other orders and fulfilled-by-eMAG groups even if the provider ignores filters", () => {
    expect(
      orderAttachments(
        [
          { order_mkt_id: 99, order_type: 3, attachments: [{ type: 1 }] },
          { order_mkt_id: 42, order_type: 2, attachments: [{ type: 1 }] },
        ],
        42,
      ),
    ).toEqual([]);
  });
  it("accepts no documents and explicitly scoped legacy flat documents", () => {
    expect(orderAttachments([], 42)).toEqual([]);
    expect(
      orderAttachments(
        [
          { order_id: 42, type: "1" },
          { order_id: 99, type: 1 },
        ],
        42,
      ),
    ).toEqual([{ order_id: 42, type: 1 }]);
  });
  it("rejects ambiguous ownership, conflicting nested ownership and malformed documents", () => {
    for (const raw of [
      [{ type: 1 }],
      [{ order_mkt_id: 42, attachments: [] }],
      [{ order_mkt_id: 42, order_type: 3, attachments: [{ order_id: 99, type: 1 }] }],
      [{ order_mkt_id: 42, order_type: 3, attachments: [{ type: "invalid" }] }],
      [
        {
          order_mkt_id: 42,
          order_type: 3,
          attachments: Array.from({ length: 41 }, () => ({ type: 1 })),
        },
      ],
    ])
      expect(() => orderAttachments(raw, 42)).toThrow("EMAG_ATTACHMENTS_UNVERIFIED");
  });
});
