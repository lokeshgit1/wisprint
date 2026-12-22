"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACTIVE_STORE_COOKIE } from "@/lib/constants";
import { getErrorMessage } from "@/lib/copy/messages.en";
import { AppError } from "@/lib/domain/errors";
import {
  AvailabilitySchema,
  CreateStoreSchema,
  UpdateStoreProfileSchema,
} from "@/lib/validation/store";
import { getAuthContext } from "@/server/auth/authContext";
import {
  createStoreForCurrentUser,
  removeStoreLogo,
  setStoreAvailability,
  updateStoreProfile,
  uploadStoreLogo,
} from "@/server/services/storesService";

export type ActionError = {
  code: string;
  message: string;
  fields?: Record<string, string>;
};

export type ActionResult<T = undefined> =
  (T extends undefined ? { ok: true } : { ok: true } & T) | { ok: false; error: ActionError };

function formatZodFields(
  issues: readonly { path: PropertyKey[]; message: string }[],
): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "form";
    if (!fields[key]) {
      fields[key] = issue.message;
    }
  }
  return fields;
}

function toActionFailure(err: unknown): { ok: false; error: ActionError } {
  if (err instanceof AppError) {
    return {
      ok: false,
      error: {
        code: err.code,
        message: getErrorMessage(err.code),
      },
    };
  }
  return {
    ok: false,
    error: {
      code: "INTERNAL",
      message: getErrorMessage("INTERNAL"),
    },
  };
}

export async function createStoreAction(input: unknown): Promise<ActionResult<{ slug: string }>> {
  const parsed = CreateStoreSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_FAILED",
        message: getErrorMessage("VALIDATION_FAILED"),
        fields: formatZodFields(parsed.error.issues),
      },
    };
  }

  let created: { storeId: string; slug: string };
  try {
    created = await createStoreForCurrentUser(parsed.data);
  } catch (err) {
    if (err instanceof AppError && err.code === "STORE_ALREADY_EXISTS") {
      redirect("/dashboard");
    }
    return toActionFailure(err);
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_STORE_COOKIE, created.storeId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  redirect("/dashboard/qr?welcome=1");
}

export async function updateStoreProfileAction(input: unknown): Promise<ActionResult> {
  const parsed = UpdateStoreProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_FAILED",
        message: getErrorMessage("VALIDATION_FAILED"),
        fields: formatZodFields(parsed.error.issues),
      },
    };
  }

  try {
    const ctx = await getAuthContext();
    await updateStoreProfile(ctx, parsed.data);
    return { ok: true };
  } catch (err) {
    return toActionFailure(err);
  }
}

export async function setStoreAvailabilityAction(
  input: unknown,
): Promise<ActionResult<{ status: "active" | "paused" }>> {
  const parsed = AvailabilitySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_FAILED",
        message: getErrorMessage("VALIDATION_FAILED"),
        fields: formatZodFields(parsed.error.issues),
      },
    };
  }

  try {
    const ctx = await getAuthContext();
    const status = await setStoreAvailability(ctx, parsed.data);
    return { ok: true, status };
  } catch (err) {
    return toActionFailure(err);
  }
}

export async function uploadStoreLogoAction(
  formData: FormData,
): Promise<ActionResult<{ logoUrl: string }>> {
  const file = formData.get("logo");
  if (!(file instanceof File)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_FAILED",
        message: getErrorMessage("VALIDATION_FAILED"),
      },
    };
  }

  try {
    const ctx = await getAuthContext();
    const logoUrl = await uploadStoreLogo(ctx, file);
    return { ok: true, logoUrl };
  } catch (err) {
    return toActionFailure(err);
  }
}

export async function removeStoreLogoAction(): Promise<ActionResult> {
  try {
    const ctx = await getAuthContext();
    await removeStoreLogo(ctx);
    return { ok: true };
  } catch (err) {
    return toActionFailure(err);
  }
}
