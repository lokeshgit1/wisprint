/**
 * Manual retention trigger against the running server.
 * Usage: CRON_SECRET=... NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000 node --experimental-strip-types scripts/job-retention.ts
 */

export {};

async function main(): Promise<void> {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://127.0.0.1:3000").replace(/\/+$/, "");
  const cronSecret = process.env.CRON_SECRET ?? "";

  if (!cronSecret) {
    console.error("CRON_SECRET environment variable is required");
    process.exit(1);
  }

  const response = await fetch(`${appUrl}/api/cron/retention`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${cronSecret}`,
    },
  });

  const text = await response.text();
  console.log(JSON.stringify({ status: response.status, body: text }));

  if (!response.ok) {
    process.exit(1);
  }
}

void main();
