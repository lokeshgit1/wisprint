import { expect, test } from "@playwright/test";
import { ORDER_REF_PATTERN } from "@/lib/constants";
import { getE2ESupabaseAdmin, makeValidPdfBytes, makeValidPngBytes } from "./helpers/fixtures";

test.describe("Public Customer Flow & Local Supabase Integration (E2E)", () => {
  test("health endpoint, landing/privacy pages, and HTTP security headers are healthy", async ({
    page,
    request,
  }) => {
    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    const healthBody = (await healthRes.json()) as {
      status: string;
      checks: { db: string };
    };
    expect(healthBody.status).toBe("ok");
    expect(healthBody.checks.db).toBe("ok");

    const homeRes = await page.goto("/");
    expect(homeRes?.status()).toBe(200);
    const headers = homeRes?.headers() ?? {};
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(
      headers["content-security-policy"] ?? headers["content-security-policy-report-only"],
    ).toContain("frame-ancestors 'none'");

    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("TC-E2E-10 & TC-EDGE-01 paused, suspended, and unknown stores show non-upload states", async ({
    page,
  }) => {
    await page.goto("/s/paused-copy-test3");
    await expect(page.getByText(/not accepting/i)).toBeVisible();
    await expect(page.locator("#customer-files")).toHaveCount(0);

    await page.goto("/s/suspended-test4");
    await expect(page.getByText(/unavailable|not available/i)).toBeVisible();
    await expect(page.locator("#customer-files")).toHaveCount(0);

    await page.goto("/s/unknown-store-9999");
    await expect(page.getByRole("heading", { name: /couldn't find this store/i })).toBeVisible();
    await expect(page.locator("#customer-files")).toHaveCount(0);
  });

  test("TC-E2E-11 inline file validation rejects unsupported .docx and 0-byte files", async ({
    page,
  }) => {
    await page.goto("/s/alpha-xerox-test1");
    await expect(page.getByRole("heading", { name: "Alpha Xerox" })).toBeVisible();

    await page.locator("#customer-files").setInputFiles([
      {
        name: "notes.docx",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        buffer: Buffer.from("fake docx payload"),
      },
      {
        name: "empty.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.alloc(0),
      },
    ]);

    await expect(page.getByText(/Only PDF, JPG and PNG/i)).toBeVisible();
    await expect(page.getByText(/This file is empty/i)).toBeVisible();
  });

  test("TC-E2E-03 & TC-INT-07 customer uploads PDF + PNG through signed local storage, receives XR- receipt, and keeps bucket private", async ({
    page,
    request,
  }) => {
    const supabase = getE2ESupabaseAdmin();
    expect(supabase).not.toBeNull();

    const uniqueName = "Aarav Kumar";
    const localPhone = "9876543291";
    const expectedPhone = "+919876543291";

    await page.goto("/s/alpha-xerox-test1");
    await page.locator("#customer-name").fill(uniqueName);
    await page.locator("#customer-phone").fill(localPhone);

    await page.locator("#customer-files").setInputFiles([
      {
        name: "assignment.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from(makeValidPdfBytes("Aarav Kumar PDF")),
      },
      {
        name: "id-scan.png",
        mimeType: "image/png",
        buffer: Buffer.from(makeValidPngBytes()),
      },
    ]);

    // Optionally customize print settings ONLY for the first file (assignment.pdf)
    await page
      .getByRole("button", { name: /\+ Print options for this file/i })
      .first()
      .click();
    await page.getByRole("button", { name: "Colour", exact: true }).click();
    await page.getByRole("button", { name: "Double-sided", exact: true }).click();
    await page.getByRole("spinbutton", { name: "Copies for assignment.pdf" }).fill("3");
    await page.getByLabel("Note for this file (optional)").fill("Pages 1-2 only");

    await page.locator('input[type="checkbox"]').check();
    await page.getByRole("button", { name: /Send to Alpha Xerox/i }).click();

    await page.waitForURL("**/s/alpha-xerox-test1/success", { timeout: 25_000 });
    await expect(page.getByRole("heading", { name: /Sent to Alpha Xerox/i })).toBeVisible();

    const orderRefLocator = page
      .locator("span.font-mono")
      .filter({ hasText: /^XR-[0-9A-HJKMNP-TV-Z]{6}$/ })
      .first();
    await expect(orderRefLocator).toBeVisible();
    const orderNumber = (await orderRefLocator.textContent())?.trim() ?? "";
    expect(orderNumber).toMatch(ORDER_REF_PATTERN);

    if (supabase) {
      const { data: orderRow, error: orderErr } = await supabase
        .from("orders")
        .select("id, submission_id, status, customer_name, customer_phone, file_count")
        .eq("order_number", orderNumber)
        .single();

      expect(orderErr).toBeNull();
      expect(orderRow?.status).toBe("NEW");
      expect(orderRow?.customer_name).toBe(uniqueName);
      expect(orderRow?.customer_phone).toBe(expectedPhone);
      expect(orderRow?.file_count).toBe(2);

      const orderId = orderRow?.id ?? "";
      const { data: fileRows, error: filesErr } = await supabase
        .from("order_files")
        .select("id, storage_path, extension, print_mode, sides, copies, instructions")
        .eq("order_id", orderId)
        .order("sort_index", { ascending: true });

      expect(filesErr).toBeNull();
      expect(fileRows?.length).toBe(2);
      expect(fileRows?.[0]?.print_mode).toBe("colour");
      expect(fileRows?.[0]?.sides).toBe("double");
      expect(fileRows?.[0]?.copies).toBe(3);
      expect(fileRows?.[0]?.instructions).toBe("Pages 1-2 only");
      expect(fileRows?.[1]?.print_mode).toBeNull();
      expect(fileRows?.[1]?.sides).toBeNull();
      expect(fileRows?.[1]?.copies).toBeNull();
      expect(fileRows?.[1]?.instructions).toBeNull();

      if (orderRow?.submission_id) {
        const { data: subRow } = await supabase
          .from("submissions")
          .select("status, customer_name, customer_phone, file_manifest")
          .eq("id", orderRow.submission_id)
          .single();
        expect(subRow?.status).toBe("finalized");
        expect(subRow?.customer_name).toBeNull();
        expect(subRow?.customer_phone).toBeNull();
        const manifestItems = Array.isArray(subRow?.file_manifest) ? subRow.file_manifest : [];
        expect(
          manifestItems.some(
            (item) =>
              item &&
              typeof item === "object" &&
              "instructions" in (item as Record<string, unknown>),
          ),
        ).toBe(false);
      }

      const firstPath = fileRows?.[0]?.storage_path ?? "";
      const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
      const anonRes = await request.get(
        `${supabaseUrl}/storage/v1/object/customer-documents/${firstPath}`,
      );
      expect(anonRes.ok()).toBe(false);

      // Clean up E2E test order + storage objects cleanly
      const storagePaths = (fileRows ?? []).map((f) => f.storage_path);
      if (storagePaths.length > 0) {
        await supabase.storage.from("customer-documents").remove(storagePaths);
      }
      await supabase.from("orders").delete().eq("id", orderId);
    }
  });

  test("TC-E2E-09 double submit creates strictly one order", async ({ page }) => {
    const supabase = getE2ESupabaseAdmin();
    await page.goto("/s/alpha-xerox-test1");

    await page.locator("#customer-name").fill("Rapid Clicker");
    await page.locator("#customer-phone").fill("9876543292");
    await page.locator("#customer-files").setInputFiles({
      name: "single.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(makeValidPdfBytes("Single E2E PDF")),
    });
    await page.locator('input[type="checkbox"]').check();

    const submitBtn = page.getByRole("button", { name: /Send to Alpha Xerox/i });
    await submitBtn.dblclick();

    await page.waitForURL("**/s/alpha-xerox-test1/success", { timeout: 25_000 });
    const orderNumber =
      (
        await page
          .locator("span.font-mono")
          .filter({ hasText: /^XR-[0-9A-HJKMNP-TV-Z]{6}$/ })
          .first()
          .textContent()
      )?.trim() ?? "";
    expect(orderNumber).toMatch(ORDER_REF_PATTERN);

    if (supabase) {
      const { data: matching } = await supabase
        .from("orders")
        .select("id")
        .eq("customer_phone", "+919876543292");
      expect(matching?.length).toBe(1);

      const orderId = matching?.[0]?.id;
      if (orderId) {
        const { data: fileRows } = await supabase
          .from("order_files")
          .select("storage_path")
          .eq("order_id", orderId);
        const paths = (fileRows ?? []).map((r) => r.storage_path);
        if (paths.length > 0) {
          await supabase.storage.from("customer-documents").remove(paths);
        }
        await supabase.from("orders").delete().eq("id", orderId);
      }
    }
  });

  test("cron auth guard & unauthenticated dashboard guards enforce 401 / redirect", async ({
    request,
  }) => {
    const unauthCron = await request.get("/api/cron/retention");
    expect(unauthCron.status()).toBe(401);

    const cronSecret = process.env.CRON_SECRET ?? "";
    const okCron = await request.get("/api/cron/retention", {
      headers: { Authorization: `Bearer ${cronSecret}` },
    });
    expect(okCron.status()).toBe(200);
    const cronBody = (await okCron.json()) as { skipped: boolean; status: string };
    expect(cronBody.skipped).toBe(false);
    expect(["succeeded", "partial"]).toContain(cronBody.status);

    const dashApiRes = await request.get("/api/dashboard/orders");
    expect(dashApiRes.status()).toBe(401);

    const dashPageRes = await request.get("/dashboard", { maxRedirects: 0 });
    expect([302, 307, 401]).toContain(dashPageRes.status());
  });
});
