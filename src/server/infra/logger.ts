import "server-only";
import { redactValue } from "@/lib/privacy/redact";

type LogLevel = "info" | "warn" | "error";

export { redactValue };

export function log(level: LogLevel, event: string, context: Record<string, unknown> = {}): void {
  const payload = {
    level,
    event,
    ts: new Date().toISOString(),
    ...(redactValue(context) as Record<string, unknown>),
  };
  const line = JSON.stringify(payload);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}
