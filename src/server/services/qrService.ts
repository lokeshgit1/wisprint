import "server-only";
import QRCode from "qrcode";
import { DEFAULT_QR_PNG_SIZE, QR_PNG_SIZES } from "@/lib/constants";
import { AppError } from "@/lib/domain/errors";
import { assertPermission, type AuthContext } from "@/server/auth/authContext";
import { getEnv } from "@/server/infra/env";
import { recordAuditEvent } from "@/server/services/auditService";

export type QrPngSize = (typeof QR_PNG_SIZES)[number];

export function isQrPngSize(value: number): value is QrPngSize {
  return (QR_PNG_SIZES as readonly number[]).includes(value);
}

export function getStoreQrUrl(slug: string): string {
  const env = getEnv();
  const origin = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");

  if (env.APP_ENV === "production") {
    const parsed = new URL(origin);
    if (
      parsed.protocol !== "https:" ||
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname.endsWith(".vercel.app")
    ) {
      throw new AppError("INTERNAL");
    }
  }

  return `${origin}/s/${slug}`;
}

export function isTestQrEnvironment(): boolean {
  return getEnv().APP_ENV !== "production";
}

export async function getQrSvg(ctx: AuthContext): Promise<string> {
  assertPermission(ctx, "qr.read");
  const url = getStoreQrUrl(ctx.storeSlug);
  return QRCode.toString(url, {
    errorCorrectionLevel: "Q",
    margin: 4,
    type: "svg",
    color: { dark: "#000000", light: "#ffffff" },
  });
}

export async function getQrPng(
  ctx: AuthContext,
  options: { size?: number; download?: boolean; requestId?: string },
): Promise<{ buffer: Buffer; filename: string }> {
  assertPermission(ctx, "qr.read");
  const size = options.size && isQrPngSize(options.size) ? options.size : DEFAULT_QR_PNG_SIZE;
  const url = getStoreQrUrl(ctx.storeSlug);

  const buffer = await QRCode.toBuffer(url, {
    errorCorrectionLevel: "Q",
    margin: 4,
    width: size,
    type: "png",
    color: { dark: "#000000", light: "#ffffff" },
  });

  if (options.download) {
    await recordAuditEvent({
      actorType: "staff",
      actorClerkUserId: ctx.userId,
      action: "qr.downloaded",
      storeId: ctx.storeId,
      requestId: options.requestId ?? null,
      metadata: { size },
    });
  }

  const suffix = isTestQrEnvironment() ? "-TEST" : "";
  return {
    buffer,
    filename: `${ctx.storeSlug}-qr${suffix}.png`,
  };
}
