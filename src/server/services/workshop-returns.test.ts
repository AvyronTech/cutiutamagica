import { it, expect } from "vitest";
import { assessWithdrawal } from "./workshop-returns";

const custom = { personalized: 1, workshopBenefit: 1, customerArtwork: 1 };
const standard = { personalized: 0, workshopBenefit: 0, customerArtwork: 0 };
it.each([
  ["2026-03-26T23:10:00Z", "2026-03-30T20:59:59.999Z"],
  ["2026-10-23T12:15:00Z", "2026-10-26T21:59:59.999Z"],
  ["2026-12-30T12:15:00Z", "2027-01-02T21:59:59.999Z"],
])("uses three local calendar days after receipt on %s", (receipt, end) => {
  const date = new Date(receipt),
    deadline = new Date(end);
  expect(assessWithdrawal([custom], date, deadline)).toMatchObject({
    deadline,
    eligibility: "eligible",
  });
  expect(assessWithdrawal([custom], date, new Date(+deadline + 1)).eligibility).toBe(
    "not_eligible",
  );
});
it("keeps statutory, mixed, legacy and unconfirmed deliveries distinct", () => {
  const date = new Date("2026-04-04T11:00:00Z"),
    now = new Date("2026-04-12T12:00:00Z");
  expect(assessWithdrawal([standard], date, now)).toMatchObject({
    commercial: null,
    eligibility: "eligible",
    deadline: new Date("2026-04-18T11:00:00Z"),
  });
  expect(assessWithdrawal([custom, standard], date, now)).toMatchObject({
    deadline: null,
    mixed: true,
    eligibility: "manual_review",
  });
  expect(assessWithdrawal([custom], null, now)).toMatchObject({
    deadline: null,
    eligibility: "manual_review",
  });
  expect(assessWithdrawal([{ ...custom, customerArtwork: 0 }], date, now).eligibility).toBe(
    "manual_review",
  );
  expect(assessWithdrawal([{ ...custom, workshopBenefit: 0 }], date, now)).toMatchObject({
    commercial: null,
    eligibility: "manual_review",
  });
});
