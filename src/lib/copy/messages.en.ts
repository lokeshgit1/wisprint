/**
 * User-facing English copy deck (DEC-035).
 * Single source of truth mirrored in docs/03-design/10-content-and-microcopy.md.
 */

import type { ClientErrorCode } from "@/lib/domain/errors";

export const messages = {
  brand: {
    name: "QR Xerox",
    tagline: "Scan. Upload. Print.",
  },
  errors: {
    VALIDATION_FAILED: "Check the highlighted fields.",
    WEBHOOK_SIGNATURE_INVALID: "Invalid request signature.",
    UNAUTHENTICATED: "Please sign in to continue.",
    NO_ACTIVE_MEMBERSHIP: "You do not have access to an active store.",
    FORBIDDEN: "You do not have permission to do this.",
    STORE_SUSPENDED: "Your store is suspended. Contact support to restore access.",
    INVITATION_EMAIL_MISMATCH: "This invitation was sent to a different email address.",
    NOT_FOUND: "This resource is not available.",
    STORE_NOT_FOUND: "Store not found. Please scan the QR code at the shop again.",
    STORE_PAUSED: "This store is not accepting uploads right now.",
    STORE_UNAVAILABLE: "This store is currently unavailable.",
    IDEMPOTENCY_CONFLICT: "Your submission changed while sending. Please try again.",
    STATUS_CONFLICT: "This order was updated by someone else. The page has been refreshed.",
    STORE_ALREADY_EXISTS: "You already have a store linked to this account.",
    INVITATION_EXISTS: "An invitation is already pending for this email address.",
    SUBMISSION_EXPIRED: "This upload session expired. Please send your files again.",
    FILE_EXPIRED: "These files are no longer available because the retention period ended.",
    INVITATION_INVALID: "This invitation link is invalid or has expired.",
    TOO_MANY_FILES: "You can send up to 10 files per order.",
    FILE_TOO_LARGE: "File is larger than 20 MB.",
    LOGO_TOO_LARGE: "Logo is larger than 1 MB.",
    LOGO_TYPE_NOT_ALLOWED: "Choose a PNG, JPG or WebP image.",
    ORDER_TOO_LARGE: "Total size exceeds 50 MB. Split into two orders.",
    FILE_TYPE_NOT_ALLOWED: "Choose a PDF, JPG or PNG file.",
    FILE_EMPTY: "This file is empty (0 B). Choose another file.",
    UPLOAD_INCOMPLETE: "Upload did not finish. Please retry.",
    FILE_SIZE_MISMATCH: "Uploaded file size did not match. Please try again.",
    FILE_CONTENT_MISMATCH:
      "This file does not match its extension. Choose a valid PDF, JPG or PNG.",
    FILE_CORRUPT: "This file appears damaged or unreadable. Choose another file.",
    INVALID_TRANSITION: "This change is not possible for the order's current status.",
    CANNOT_MODIFY_OWNER: "The store owner cannot be disabled or changed here.",
    RATE_LIMITED: "Too many attempts. Please wait a moment and try again.",
    INTERNAL: "Something went wrong. Try again.",
    SERVICE_UNAVAILABLE: "Service is temporarily unavailable. Try again in a moment.",
    NETWORK_ERROR: "No internet connection. Check your connection and try again.",
  } satisfies Record<ClientErrorCode, string>,
  fields: {
    "field.name.required": "Enter your name",
    "field.name.min": "Name must be at least 2 characters",
    "field.name.max": "Name can be up to 60 characters",
    "field.phone.invalid": "Enter a 10-digit mobile number",
    "field.phone.store": "Enter a 10-digit phone number with area code",
    "field.files.required": "Choose at least one file",
    "field.consent.required": "Tick the box to agree before sending",
    "field.instructions.max": "Instructions can be up to 500 characters",
    "field.fileInstructions.max": "File note can be up to 300 characters",
    "field.copies.range": "Copies must be between 1 and 99",
    "field.storeName.range": "Store name must be 2–80 characters",
    "field.address.range": "Address must be 5–300 characters",
    "field.cancelReason.max": "Reason can be up to 200 characters",
    "field.email.invalid": "Enter a valid email address",
    "field.suspendReason.range": "Reason must be 5–300 characters",
  },
  onboarding: {
    title: "Create your store",
    sub: "Customers will see these details when they scan your QR code.",
    submit: "Create store",
    nameHint: "Shown at the top of your upload page.",
    phoneHint: "Mobile or landline.",
  },
  welcome: {
    title: "Your store is live",
    steps: [
      "Download or print your QR code.",
      "Scan it with your phone and send a test file.",
      "Keep this dashboard open at the counter.",
    ],
    testOrder: "Cancel your test order when done.",
  },
  qr: {
    title: "Your QR code",
    instruction: "Print this QR and place it at your counter.",
    stable: "This QR never changes, even if you edit your store details.",
    download: "Download PNG",
    copy: "Copy link",
    copied: "Link copied",
    poster: "Print poster",
    testBanner: "Test QR. Do not print for customers.",
  },
  poster: {
    headline: "Send your files to print. No WhatsApp.",
    retention: "Files deleted automatically after printing",
    poweredBy: "Powered by QR Xerox",
  },
  profile: {
    title: "Store profile",
    saved: "Saved. Your QR code has not changed.",
    discard: "Discard changes?",
    qrUnchanged: "Your QR code does not change when you edit these.",
    showPhone: "Show phone on my upload page",
    logoHint: "PNG, JPG or WebP, up to 1 MB",
  },
  settings: {
    title: "Settings",
    retention:
      "Files are deleted automatically 72 hours after an order is completed, 24 hours after it is cancelled, and 7 days after it was received at the latest. You can't change this.",
  },
  availability: {
    accepting: "Accepting uploads",
    paused: "Paused",
    pauseConfirm:
      "Customers will see that you are not accepting uploads. Orders already received are not affected.",
    pausedBanner: 'Uploads are paused. Customers see a "not accepting uploads" message.',
    suspendedBanner:
      "This store has been suspended by the platform. You can finish existing orders.",
    resume: "Resume uploads",
  },
  access: {
    ownerOnly: "Only the store owner can change this.",
  },
} as const;

export function getErrorMessage(code: string): string {
  if (Object.prototype.hasOwnProperty.call(messages.errors, code)) {
    return messages.errors[code as ClientErrorCode];
  }
  return messages.errors.INTERNAL;
}

export function getFieldMessage(key: string): string {
  if (Object.prototype.hasOwnProperty.call(messages.fields, key)) {
    return messages.fields[key as keyof typeof messages.fields];
  }
  return key;
}
