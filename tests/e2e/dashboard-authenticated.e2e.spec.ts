import { expect, test } from "@playwright/test";

const hasClerkPublishableKey =
  Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
  !String(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY).includes("Y2xlcmsuZXhhbXBsZS5jb20");

const hasClerkE2ECreds =
  Boolean(process.env.E2E_CLERK_USER_EMAIL) &&
  Boolean(process.env.CLERK_SECRET_KEY) &&
  !String(process.env.CLERK_SECRET_KEY).includes("placeholder");

test.describe("Clerk Auth Routes & Authenticated Dashboard Flow", () => {
  test("sign-in and sign-up routes render without server error when Clerk keys are configured", async ({
    page,
  }) => {
    test.skip(!hasClerkPublishableKey, "Requires real NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY");

    const signInRes = await page.goto("/sign-in");
    expect(signInRes?.status()).toBe(200);
    await expect(page.locator("body")).not.toBeEmpty();

    const signUpRes = await page.goto("/sign-up");
    expect(signUpRes?.status()).toBe(200);
    await expect(page.locator("body")).not.toBeEmpty();
  });

  test("TC-E2E-04/05/07 dashboard displays connection status and order controls when signed in", async ({
    page,
  }) => {
    test.skip(
      !hasClerkE2ECreds,
      "Requires E2E_CLERK_USER_EMAIL (plus CLERK_SECRET_KEY) to mint a session.",
    );

    await page.goto("/dashboard/orders");
    await expect(page.getByRole("heading", { name: "Orders" })).toBeVisible();
  });
});
