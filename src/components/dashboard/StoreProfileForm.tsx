"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MapPin, Phone, ShieldAlert, Upload, FileUp } from "lucide-react";
import { toast } from "sonner";
import { getFieldMessage, messages } from "@/lib/copy/messages.en";
import { UpdateStoreProfileSchema, type UpdateStoreProfileInput } from "@/lib/validation/store";
import {
  removeStoreLogoAction,
  updateStoreProfileAction,
  uploadStoreLogoAction,
} from "@/server/actions/stores";
import type { StoreProfileView } from "@/server/services/storesService";

export function StoreProfileForm({ profile }: { profile: StoreProfileView }) {
  const router = useRouter();
  const isSuspended = profile.status === "suspended";
  const [logoUrl, setLogoUrl] = useState<string | null>(profile.logoUrl);
  const [isLogoPending, startLogoTransition] = useTransition();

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
    const result = await updateStoreProfileAction(values);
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
    }
    toast.error(result.error.message);
  });

  const handleLogoUpload = (file: File | undefined) => {
    if (!file) return;
    const formData = new FormData();
    formData.set("logo", file);

    startLogoTransition(async () => {
      const result = await uploadStoreLogoAction(formData);
      if (result.ok) {
        setLogoUrl(result.logoUrl);
        toast.success("Logo updated");
        router.refresh();
      } else {
        toast.error(result.error.message);
      }
    });
  };

  const handleLogoRemove = () => {
    startLogoTransition(async () => {
      const result = await removeStoreLogoAction();
      if (result.ok) {
        setLogoUrl(null);
        toast.success("Logo removed");
        router.refresh();
      } else {
        toast.error(result.error.message);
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
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[rgba(17,19,24,0.14)] bg-white px-4 py-2 text-xs font-semibold text-[#111318] shadow-xs transition-colors hover:bg-[#f2f0e9]">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isLogoPending ? "Uploading..." : logoUrl ? "Change" : "Upload logo"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={isSuspended || isLogoPending}
                  onChange={(e) => handleLogoUpload(e.target.files?.[0])}
                  className="sr-only"
                />
              </label>
              {logoUrl ? (
                <button
                  type="button"
                  disabled={isSuspended || isLogoPending}
                  onClick={handleLogoRemove}
                  className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-60"
                >
                  Remove
                </button>
              ) : null}
            </div>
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
