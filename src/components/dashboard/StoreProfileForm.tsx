"use client";

import { useState, useTransition } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, FileUp, MapPin, Phone, ShieldAlert, Upload } from "lucide-react";
import { toast } from "sonner";
import { ApiError, apiFetch } from "@/client/apiFetch";
import {
  buildSignInRedirectUrl,
  runServerAction,
  runWithSessionRetry,
} from "@/client/serverAction";
import { uploadFilesBatch } from "@/client/uploadManager";
import { getErrorMessage, getFieldMessage, messages } from "@/lib/copy/messages.en";
import {
  validateLogoClientFile,
  type AllowedLogoExt,
  type AllowedLogoMime,
} from "@/lib/domain/files";
import { UpdateStoreProfileSchema, type UpdateStoreProfileInput } from "@/lib/validation/store";
import { removeStoreLogoAction, updateStoreProfileAction } from "@/server/actions/stores";
import type { StoreProfileView } from "@/server/services/storesService";

type LogoIntentResponse = {
  fileId: string;
  ext: AllowedLogoExt;
  signedUrl: string;
  token: string;
  contentType: AllowedLogoMime;
};

export function StoreProfileForm({ profile }: { profile: StoreProfileView }) {
  const router = useRouter();
  const { getToken } = useAuth();
  const isSuspended = profile.status === "suspended";
  const [logoOverride, setLogoOverride] = useState<{
    url: string | null;
    base: string | null;
  } | null>(null);
  const [logoAction, setLogoAction] = useState<"idle" | "uploading" | "removing">("idle");
  const [logoError, setLogoError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isActionPending, startLogoTransition] = useTransition();

  const logoUrl =
    logoOverride && logoOverride.base === profile.logoUrl ? logoOverride.url : profile.logoUrl;
  const isLogoBusy = isActionPending || logoAction !== "idle";

  const refreshSession = () => getToken({ skipCache: true });
  const redirectOnUnauthenticated = () => router.replace(buildSignInRedirectUrl());

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UpdateStoreProfileInput>({
    resolver: zodResolver(UpdateStoreProfileSchema),
    defaultValues: {
      name: profile.name,
      phone: profile.phone.replace(/^\+91/, ""),
      address: profile.address,
      publicPhoneVisible: profile.publicPhoneVisible,
    },
  });

  const watched = useWatch({ control });
  const previewName = watched.name?.trim() || profile.name;
  const previewPhone = watched.phone?.trim() || profile.phone.replace(/^\+91/, "");
  const previewAddress = watched.address?.trim() || profile.address;
  const previewShowPhone = watched.publicPhoneVisible ?? profile.publicPhoneVisible;
  const monogram = previewName.charAt(0).toUpperCase() || "Q";

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const result = await runServerAction(() => updateStoreProfileAction(values), {
      refreshSession,
      onUnauthenticated: redirectOnUnauthenticated,
    });
    if (result.ok) {
      toast.success(messages.profile.saved);
      router.refresh();
      return;
    }

    if (result.error.fields) {
      for (const [field, msgKey] of Object.entries(result.error.fields)) {
        if (field === "name" || field === "phone" || field === "address") {
          setError(field, { message: msgKey });
        }
      }
    } else {
      setFormError(result.error.message);
    }
    toast.error(result.error.message);
  });

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file || isSuspended || isLogoBusy) return;

    const validationCode = validateLogoClientFile({
      name: file.name,
      size: file.size,
      type: file.type,
    });
    if (validationCode) {
      const msg = getErrorMessage(validationCode);
      setLogoError(msg);
      toast.error(msg);
      return;
    }

    setLogoError(null);
    setLogoAction("uploading");

    try {
      await refreshSession().catch(() => null);

      const intent = await runWithSessionRetry(
        () =>
          apiFetch<LogoIntentResponse>("/api/dashboard/store-profile/logo/intent", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: file.name,
              size: file.size,
              type: file.type,
            }),
          }),
        { refreshSession, onUnauthenticated: redirectOnUnauthenticated },
      );

      const { allSucceeded, progress } = await uploadFilesBatch({
        tasks: [
          {
            clientFileId: intent.fileId,
            file,
            signedUrl: intent.signedUrl,
            contentType: intent.contentType,
          },
        ],
        concurrency: 1,
        onUpdate: () => undefined,
      });

      if (!allSucceeded) {
        const uploadErr = progress[intent.fileId]?.errorCode;
        const msg =
          uploadErr === "FILE_TOO_LARGE"
            ? getErrorMessage("LOGO_TOO_LARGE")
            : uploadErr === "FILE_TYPE_NOT_ALLOWED"
              ? getErrorMessage("LOGO_TYPE_NOT_ALLOWED")
              : getErrorMessage("UPLOAD_INCOMPLETE");
        setLogoError(msg);
        toast.error(msg);
        return;
      }

      const finalized = await runWithSessionRetry(
        () =>
          apiFetch<{ logoUrl: string }>("/api/dashboard/store-profile/logo/finalize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              fileId: intent.fileId,
              ext: intent.ext,
            }),
          }),
        { refreshSession, onUnauthenticated: redirectOnUnauthenticated },
      );

      setLogoOverride({ url: finalized.logoUrl, base: profile.logoUrl });
      toast.success("Logo updated");
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : typeof navigator !== "undefined" && navigator.onLine === false
            ? getErrorMessage("NETWORK_ERROR")
            : getErrorMessage("INTERNAL");
      setLogoError(msg);
      toast.error(msg);
    } finally {
      setLogoAction("idle");
    }
  };

  const handleLogoRemove = () => {
    if (isSuspended || isLogoBusy) return;
    setLogoError(null);
    setLogoAction("removing");
    startLogoTransition(async () => {
      try {
        const result = await runServerAction(() => removeStoreLogoAction(), {
          refreshSession,
          onUnauthenticated: redirectOnUnauthenticated,
        });
        if (result.ok) {
          setLogoOverride({ url: null, base: profile.logoUrl });
          toast.success("Logo removed");
          router.refresh();
        } else {
          setLogoError(result.error.message);
          toast.error(result.error.message);
        }
      } finally {
        setLogoAction("idle");
      }
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Form Platter */}
      <form onSubmit={onSubmit} className="space-y-6 lg:col-span-7" noValidate>
        <div className="qx-dash-card space-y-5 rounded-2xl p-6 sm:p-7">
          {isSuspended ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Editing is disabled while store status is suspended.</span>
            </div>
          ) : null}

          {formError ? (
            <div
              role="alert"
              className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="profile-name"
              className="block text-xs font-semibold tracking-wide text-[#4b5262] uppercase"
            >
              Store name
            </label>
            <input
              id="profile-name"
              type="text"
              disabled={isSuspended}
              {...register("name")}
              className="mt-2 h-11 w-full rounded-xl border border-[rgba(17,19,24,0.12)] bg-[#faf9f6] px-3.5 text-sm font-medium text-[#111318] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none disabled:opacity-60"
            />
            {errors.name?.message ? (
              <p className="mt-1.5 text-xs font-medium text-red-600">
                {getFieldMessage(errors.name.message)}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="profile-phone"
              className="block text-xs font-semibold tracking-wide text-[#4b5262] uppercase"
            >
              Store phone
            </label>
            <div className="mt-2 flex items-center">
              <span className="qx-dash-mono flex h-11 items-center rounded-l-xl border border-r-0 border-[rgba(17,19,24,0.12)] bg-[#eceae2] px-3.5 text-sm font-semibold text-[#4b5262]">
                +91
              </span>
              <input
                id="profile-phone"
                type="tel"
                disabled={isSuspended}
                {...register("phone")}
                className="qx-dash-mono h-11 w-full rounded-r-xl border border-[rgba(17,19,24,0.12)] bg-[#faf9f6] px-3.5 text-sm font-medium text-[#111318] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none disabled:opacity-60"
              />
            </div>
            {errors.phone?.message ? (
              <p className="mt-1.5 text-xs font-medium text-red-600">
                {getFieldMessage(errors.phone.message)}
              </p>
            ) : null}

            <label className="mt-3 flex cursor-pointer items-center gap-2.5 rounded-xl border border-[rgba(17,19,24,0.08)] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#111318] transition-colors hover:bg-[#f2f0e9]">
              <input
                type="checkbox"
                disabled={isSuspended}
                {...register("publicPhoneVisible")}
                className="h-4 w-4 rounded border-[rgba(17,19,24,0.25)] accent-[#2563EB]"
              />
              <span>{messages.profile.showPhone}</span>
            </label>
          </div>

          <div>
            <label
              htmlFor="profile-address"
              className="block text-xs font-semibold tracking-wide text-[#4b5262] uppercase"
            >
              Address
            </label>
            <textarea
              id="profile-address"
              rows={3}
              disabled={isSuspended}
              {...register("address")}
              className="mt-2 w-full rounded-xl border border-[rgba(17,19,24,0.12)] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#111318] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none disabled:opacity-60"
            />
            {errors.address?.message ? (
              <p className="mt-1.5 text-xs font-medium text-red-600">
                {getFieldMessage(errors.address.message)}
              </p>
            ) : null}
          </div>

          <div className="border-t border-[rgba(17,19,24,0.08)] pt-5">
            <p className="text-xs font-semibold tracking-wide text-[#4b5262] uppercase">
              Logo (optional)
            </p>
            <p className="mt-1 text-xs text-[#666d7d]">{messages.profile.logoHint}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3.5">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt=""
                  width={64}
                  height={64}
                  className="h-16 w-16 rounded-2xl border border-[rgba(17,19,24,0.1)] bg-white object-contain p-1"
                />
              ) : (
                <div className="qx-dash-display flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-[rgba(17,19,24,0.2)] bg-[#faf9f6] text-lg font-bold text-[#666d7d]">
                  {monogram}
                </div>
              )}
              <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-[rgba(17,19,24,0.14)] bg-white px-4 py-2 text-xs font-semibold text-[#111318] shadow-xs transition-colors focus-within:ring-2 focus-within:ring-[#2563EB]/40 focus-within:ring-offset-2 hover:bg-[#f2f0e9]">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {logoAction === "uploading" ? "Uploading..." : logoUrl ? "Change" : "Upload logo"}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={isSuspended || isLogoBusy}
                  onChange={(e) => {
                    const selectedFile = e.currentTarget.files?.[0];
                    e.currentTarget.value = "";
                    void handleLogoUpload(selectedFile);
                  }}
                  className="sr-only"
                />
              </label>
              {logoUrl ? (
                <button
                  type="button"
                  disabled={isSuspended || isLogoBusy}
                  onClick={handleLogoRemove}
                  className="min-h-9 rounded-full px-2 text-xs font-semibold text-red-600 hover:underline focus-visible:ring-2 focus-visible:ring-red-600/40 focus-visible:outline-none disabled:opacity-60"
                >
                  {logoAction === "removing" ? "Removing..." : "Remove"}
                </button>
              ) : null}
            </div>
            {logoError ? (
              <p
                role="alert"
                className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-red-600"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{logoError}</span>
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(17,19,24,0.08)] pt-4">
            <p className="text-xs text-[#666d7d]">{messages.profile.qrUnchanged}</p>
            <button
              type="submit"
              disabled={isSuspended || isSubmitting}
              className="h-10 rounded-full bg-[#2563EB] px-6 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1d4ed8] disabled:opacity-60"
            >
              {isSubmitting ? "Saving..." : "Save changes"}
            </button>
          </div>
        </div>
      </form>

      {/* Right Live Customer Mobile Preview */}
      <aside className="qx-dash-card qx-dash-crop rounded-2xl p-6 lg:col-span-5">
        <div className="flex items-center justify-between gap-2">
          <p className="qx-dash-mono text-[11px] font-medium tracking-[0.14em] text-[#666d7d] uppercase">
            Live Customer Preview
          </p>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
            Updates live
          </span>
        </div>

        {/* Obsidian Smartphone Bezel */}
        <div className="mx-auto mt-5 max-w-[300px] rounded-[2.2rem] border border-white/15 bg-[#0a0d12] p-2.5 shadow-[0_24px_48px_-16px_rgba(10,13,18,0.45)]">
          <div className="overflow-hidden rounded-[1.75rem] bg-[#f7f6f2]">
            {/* Browser Top Chrome */}
            <div className="border-b border-[rgba(17,19,24,0.08)] bg-white px-4 pt-3 pb-2.5">
              <div className="mx-auto mb-2.5 h-1 w-12 rounded-full bg-[#e5e7eb]" />
              <div className="qx-dash-mono truncate rounded-full bg-[#f7f6f2] px-3 py-1 text-center text-[10px] text-[#666d7d]">
                /s/{profile.slug}
              </div>
            </div>

            {/* Simulated Store Upload Card */}
            <div className="space-y-4 p-4">
              <div className="flex items-start gap-3">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl}
                    alt=""
                    className="h-11 w-11 shrink-0 rounded-xl border border-[rgba(17,19,24,0.1)] bg-white object-contain p-0.5"
                  />
                ) : (
                  <div className="qx-dash-display flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#111318] text-sm font-bold text-white">
                    {monogram}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="qx-dash-display truncate text-base font-bold text-[#111318]">
                    {previewName}
                  </p>
                  <p className="mt-0.5 flex items-start gap-1 text-[11px] leading-snug text-[#4b5262]">
                    <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-[#666d7d]" aria-hidden="true" />
                    <span className="line-clamp-2">{previewAddress}</span>
                  </p>
                </div>
              </div>

              {previewShowPhone ? (
                <div className="qx-dash-mono inline-flex items-center gap-1.5 rounded-full border border-[rgba(17,19,24,0.1)] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111318]">
                  <Phone className="h-3 w-3 text-[#2563EB]" aria-hidden="true" />
                  <span>+91 {previewPhone}</span>
                </div>
              ) : null}

              <div className="rounded-xl border border-dashed border-[#2563EB]/40 bg-white p-4 text-center">
                <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                </div>
                <p className="mt-2 text-xs font-semibold text-[#111318]">Select files to print</p>
                <p className="mt-0.5 text-[10px] text-[#666d7d]">PDF, PNG, JPG · up to 20 MB</p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
