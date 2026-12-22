import { describe, expect, it } from "vitest";
import { hashIp, normalizeIpForHash, timingSafeEqualStrings } from "@/server/infra/crypto";

describe("server/infra/crypto", () => {
  it("TC-UNIT-14 reduces IPv6 addresses to /64 and strips IPv4-mapped prefix", () => {
    expect(normalizeIpForHash("::ffff:203.0.113.9")).toBe("203.0.113.9");
    expect(normalizeIpForHash("2001:0db8:85a3:0000:1319:8a2e:0370:7344")).toBe(
      "2001:0db8:85a3:0000::/64",
    );
  });

  it("TC-UNIT-14 generates stable 16-char salted IP hashes", () => {
    const salt = "test_salt_that_is_over_32_characters_long";
    const h1 = hashIp("2001:0db8:85a3:0000:1111:2222:3333:4444", salt);
    const h2 = hashIp("2001:0db8:85a3:0000:aaaa:bbbb:cccc:dddd", salt);
    expect(h1).toMatch(/^[0-9a-f]{16}$/);
    expect(h1).toBe(h2);
  });

  it("performs timing-safe string comparison", () => {
    expect(timingSafeEqualStrings("abc", "abc")).toBe(true);
    expect(timingSafeEqualStrings("abc", "abd")).toBe(false);
    expect(timingSafeEqualStrings("abc", "abcd")).toBe(false);
  });
});
