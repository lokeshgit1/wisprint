"use client";

import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight } from "lucide-react";
import { buildSignInRedirectUrl, runServerAction } from "@/client/serverAction";
import { getFieldMessage, messages } from "@/lib/copy/messages.en";
import { CreateStoreSchema, type CreateStoreInput } from "@/lib/validation/store";
import { createStoreAction } from "@/server/actions/stores";

export function OnboardingForm() {
  const router = useRouter();
  const { getToken } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateStoreInput>({
    resolver: zodResolver(CreateStoreSchema),
    defaultValues: {
      name: "",
      phone: "",
      address: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const result = await runServerAction(() => createStoreAction(values), {
      refreshSession: () => getToken({ skipCache: true }),
      onUnauthenticated: () => router.replace(buildSignInRedirectUrl()),
    });
    if (result && !result.ok) {
      if (result.error.fields) {
        for (const [field, msgKey] of Object.entries(result.error.fields)) {
          if (field === "name" || field === "phone" || field === "address") {
            setError(field, { message: msgKey });
          }
        }
      }
      setServerError(result.error.message);
    }
  });

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-5" noValidate>
      {serverError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {serverError}
        </div>
      ) : null}

      <div>
        <label
          htmlFor="store-name"
          className="block text-xs font-semibold tracking-wide text-[#4b5262] uppercase"
        >
          Store name
        </label>
        <input
          id="store-name"
          type="text"
          {...register("name")}
          placeholder="Lakshmi Xerox"
          className="mt-2 h-11 w-full rounded-xl border border-[rgba(17,19,24,0.13)] bg-[#faf9f6] px-3.5 text-sm font-medium text-[#111318] placeholder:text-[#8b95a6] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none"
          aria-invalid={Boolean(errors.name)}
        />
        <p className="mt-1.5 text-xs text-[#666d7d]">{messages.onboarding.nameHint}</p>
        {errors.name?.message ? (
          <p className="mt-1 text-xs font-medium text-red-600">
            {getFieldMessage(errors.name.message)}
          </p>
        ) : null}
      </div>

      <div>
        <label
          htmlFor="store-phone"
          className="block text-xs font-semibold tracking-wide text-[#4b5262] uppercase"
        >
          Store phone
        </label>
        <div className="mt-2 flex items-center">
          <span className="qx-auth-mono flex h-11 items-center rounded-l-xl border border-r-0 border-[rgba(17,19,24,0.13)] bg-[#eceae2] px-3.5 text-sm font-semibold text-[#4b5262]">
            +91
          </span>
          <input
            id="store-phone"
            type="tel"
            {...register("phone")}
            placeholder="020 2612 3456"
            className="qx-auth-mono h-11 w-full rounded-r-xl border border-[rgba(17,19,24,0.13)] bg-[#faf9f6] px-3.5 text-sm font-medium text-[#111318] placeholder:font-sans placeholder:text-[#8b95a6] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none"
            aria-invalid={Boolean(errors.phone)}
          />
        </div>
        <p className="mt-1.5 text-xs text-[#666d7d]">{messages.onboarding.phoneHint}</p>
        {errors.phone?.message ? (
          <p className="mt-1 text-xs font-medium text-red-600">
            {getFieldMessage(errors.phone.message)}
          </p>
        ) : null}
      </div>

      <div>
        <label
          htmlFor="store-address"
          className="block text-xs font-semibold tracking-wide text-[#4b5262] uppercase"
        >
          Address
        </label>
        <textarea
          id="store-address"
          rows={3}
          {...register("address")}
          placeholder="Shop 4, College Road, Pune"
          className="mt-2 w-full rounded-xl border border-[rgba(17,19,24,0.13)] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#111318] placeholder:text-[#8b95a6] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none"
          aria-invalid={Boolean(errors.address)}
        />
        {errors.address?.message ? (
          <p className="mt-1 text-xs font-medium text-red-600">
            {getFieldMessage(errors.address.message)}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#2563EB] px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1d4ed8] disabled:opacity-60"
      >
        <span>{isSubmitting ? "Creating store..." : messages.onboarding.submit}</span>
        {!isSubmitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
      </button>
    </form>
  );
}
