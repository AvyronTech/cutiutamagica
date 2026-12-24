import { storeText } from "@/i18n/storefront";
import { formatCustomerBirthday, type CustomerBirthday } from "@/lib/customer-profile";

export function CustomerBirthDateField({
  birthday,
  className,
}: {
  birthday?: CustomerBirthday | null;
  className?: string;
}) {
  const saved = formatCustomerBirthday(birthday);
  return (
    <label className={className}>
      {storeText("Data nașterii (opțional)")}
      <input
        key={saved}
        name="birthDate"
        type="text"
        inputMode="numeric"
        autoComplete="bday"
        placeholder="dd/mm/yyyy"
        maxLength={10}
        defaultValue={saved}
        onChange={(event) => {
          const input = event.currentTarget;
          const raw = input.value;
          const caret = raw.slice(0, input.selectionStart ?? raw.length).replace(/\D/g, "").length;
          const digits = raw.replace(/\D/g, "").slice(0, 8);
          const formatted = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]
            .filter(Boolean)
            .join("/");
          if (raw === formatted) return;
          input.value = formatted;
          const position = Math.min(
            formatted.length,
            caret + Number(caret > 2) + Number(caret > 4),
          );
          input.setSelectionRange(position, position);
        }}
      />
    </label>
  );
}
