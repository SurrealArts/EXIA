import { describe, it, expect } from "vitest";
import { checkHoneypot, resolveHoneypotAction, resolveHoneypotTimeoutMs } from "./honeypotTrap.js";

describe("checkHoneypot", () => {
  function makeMessage({ channelId, isAdmin = false, guildId = "guild1" }) {
    return {
      guildId,
      channelId,
      author: { id: "user1" },
      member: {
        permissions: {
          has(perm) {
            return isAdmin && perm === "Administrator";
          },
        },
      },
    };
  }

  it("returns not triggered when no honeypot is configured", () => {
    const message = makeMessage({ channelId: "123" });
    const result = checkHoneypot(message, { honeypot_channel_id: null });
    expect(result.triggered).toBe(false);
    expect(result.whitelisted).toBe(false);
  });

  it("returns not triggered when message is in a different channel", () => {
    const message = makeMessage({ channelId: "general" });
    const result = checkHoneypot(message, { honeypot_channel_id: "honey_channel" });
    expect(result.triggered).toBe(false);
  });

  it("returns triggered + whitelisted for admin in honeypot", () => {
    const message = makeMessage({ channelId: "honey_channel", isAdmin: true });
    const result = checkHoneypot(message, { honeypot_channel_id: "honey_channel" });
    expect(result.triggered).toBe(true);
    expect(result.whitelisted).toBe(true);
  });

  it("returns triggered + not whitelisted for non-admin in honeypot", () => {
    const message = makeMessage({ channelId: "honey_channel", isAdmin: false });
    const result = checkHoneypot(message, { honeypot_channel_id: "honey_channel" });
    expect(result.triggered).toBe(true);
    expect(result.whitelisted).toBe(false);
  });

  it("isolates honeypot config per guild", () => {
    const message = {
      guildId: "guild2",
      channelId: "honey_channel",
      member: null,
    };
    const result = checkHoneypot(message, { honeypot_channel_id: "honey_channel" });
    expect(result.triggered).toBe(true);
  });

  it("handles missing member gracefully (null)", () => {
    const message = {
      guildId: "guild1",
      channelId: "honey_channel",
      author: { id: "user1" },
      member: null,
    };
    const result = checkHoneypot(message, { honeypot_channel_id: "honey_channel" });
    expect(result.triggered).toBe(true);
    expect(result.whitelisted).toBe(false);
  });

  it("returns not triggered when guildConfig has no honeypot_channel_id", () => {
    const message = makeMessage({ channelId: "honey_channel" });
    const result = checkHoneypot(message, {});
    expect(result.triggered).toBe(false);
  });
});

describe("resolveHoneypotAction", () => {
  it("returns the configured action when it is valid", () => {
    expect(resolveHoneypotAction({ honeypot_action: "timeout" })).toBe("timeout");
    expect(resolveHoneypotAction({ honeypot_action: "kick" })).toBe("kick");
    expect(resolveHoneypotAction({ honeypot_action: "ban" })).toBe("ban");
  });

  it("falls back to ban when the config is missing", () => {
    expect(resolveHoneypotAction(undefined)).toBe("ban");
    expect(resolveHoneypotAction(null)).toBe("ban");
    expect(resolveHoneypotAction({})).toBe("ban");
  });

  it("falls back to ban for an invalid action", () => {
    expect(resolveHoneypotAction({ honeypot_action: "warn" })).toBe("ban");
    expect(resolveHoneypotAction({ honeypot_action: "BAN" })).toBe("ban");
    expect(resolveHoneypotAction({ honeypot_action: "" })).toBe("ban");
    expect(resolveHoneypotAction({ honeypot_action: 4 })).toBe("ban");
  });
});

describe("resolveHoneypotTimeoutMs", () => {
  it("converts configured seconds to milliseconds", () => {
    expect(resolveHoneypotTimeoutMs({ honeypot_timeout_seconds: 900 })).toBe(900_000);
  });

  it("defaults to 10 minutes when the config is missing", () => {
    expect(resolveHoneypotTimeoutMs(undefined)).toBe(600_000);
    expect(resolveHoneypotTimeoutMs(null)).toBe(600_000);
    expect(resolveHoneypotTimeoutMs({})).toBe(600_000);
  });

  it("defaults to 10 minutes for non-positive seconds", () => {
    expect(resolveHoneypotTimeoutMs({ honeypot_timeout_seconds: 0 })).toBe(600_000);
    expect(resolveHoneypotTimeoutMs({ honeypot_timeout_seconds: -120 })).toBe(600_000);
  });

  it("clamps to the 28-day maximum", () => {
    expect(resolveHoneypotTimeoutMs({ honeypot_timeout_seconds: 40320 * 60 })).toBe(
      40320 * 60 * 1000,
    );
    expect(resolveHoneypotTimeoutMs({ honeypot_timeout_seconds: 999_999_999 })).toBe(
      40320 * 60 * 1000,
    );
  });
});
