import { z } from "zod";

export type PhoneKind = "mobile" | "any";

export function normalizeIndianPhone(input: string, kind: PhoneKind): string | null {
  let digits = input.replace(/[\s.\-()]/g, "");

  if (digits.startsWith("+91")) {
    digits = digits.slice(3);
  } else if (digits.startsWith("0091")) {
    digits = digits.slice(4);
  } else if (digits.startsWith("91") && digits.length === 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0") && digits.length === 11) {
    digits = digits.slice(1);
  }

  if (!/^[0-9]{10}$/.test(digits)) {
    return null;
  }

  const firstDigit = digits.charAt(0);
  if (kind === "mobile" && !/^[6-9]$/.test(firstDigit)) {
    return null;
  }
  if (kind === "any" && !/^[1-9]$/.test(firstDigit)) {
    return null;
  }

  return `+91${digits}`;
}

export function formatIndianPhoneDisplay(e164: string): string {
  const match = /^\+91(\d{5})(\d{5})$/.exec(e164);
  if (!match) {
    return e164;
  }
  return `+91 ${match[1]} ${match[2]}`;
}

export function maskIndianPhone(e164: string): string {
  const match = /^\+91\d{6}(\d{4})$/.exec(e164);
  if (!match) {
    return "+91******";
  }
  return `+91******${match[1]}`;
}

export const IndianMobileSchema = z.string().transform((val, ctx) => {
  const normalized = normalizeIndianPhone(val, "mobile");
  if (!normalized) {
    ctx.addIssue({
      code: "custom",
      message: "field.phone.invalid",
    });
    return z.NEVER;
  }
  return normalized;
});

export const StorePhoneSchema = z.string().transform((val, ctx) => {
  const normalized = normalizeIndianPhone(val, "any");
  if (!normalized) {
    ctx.addIssue({
      code: "custom",
      message: "field.phone.store",
    });
    return z.NEVER;
  }
  return normalized;
});
