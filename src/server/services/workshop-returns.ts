// Use the policy saved at configuration time. A stock design or a note alone
// cannot establish the statutory exception for clearly personalized goods.
export type ReturnLine = { personalized: number; workshopBenefit: number; customerArtwork: number };

const localDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Bucharest",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
function calendarDay(at: Date) {
  const parts = localDate.formatToParts(at);
  const value = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(value("year"), value("month") - 1, value("day"));
}
function commercialDeadline(received: Date) {
  // Midnight after the third calendar day, including weekends and DST changes.
  const midnight = calendarDay(received) + 4 * 86400000;
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Bucharest",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(midnight),
  );
  return new Date(midnight - hour * 3600000 - 1);
}
export function assessWithdrawal(lines: ReturnLine[], delivered: Date | null, submitted: Date) {
  const personalized = lines.some((l) => l.personalized);
  const workshop = lines.filter((l) => l.workshopBenefit);
  const commercial = workshop.length && delivered ? commercialDeadline(delivered) : null;
  const mixed = workshop.length > 0 && workshop.length !== lines.length;
  const clear = workshop.length > 0 && !mixed && workshop.every((l) => l.customerArtwork);
  const deadline = mixed
    ? null
    : (commercial ??
      (delivered && !personalized ? new Date(delivered.getTime() + 14 * 86400000) : null));
  const eligibility =
    !deadline || (personalized && !clear)
      ? "manual_review"
      : submitted <= deadline
        ? "eligible"
        : "not_eligible";
  return { deadline, eligibility, personalized, commercial, mixed } as const;
}
