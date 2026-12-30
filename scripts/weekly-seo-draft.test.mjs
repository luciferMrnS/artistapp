import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAggregatePayload,
  buildRefreshPayload,
  getDateRanges,
} from "./weekly-seo-draft.mjs";

test("Search Console windows are consecutive completed 28-day periods", () => {
  const ranges = getDateRanges(new Date("2025-01-02T00:00:00.000Z"));

  assert.deepEqual(ranges, {
    current: { startDate: "2024-12-03", endDate: "2024-12-30" },
    previous: { startDate: "2024-11-05", endDate: "2024-12-02" },
  });
});

test("Search Console request has no dimensions or query/page-level data", () => {
  assert.deepEqual(
    buildAggregatePayload({
      startDate: "2024-12-04",
      endDate: "2024-12-31",
    }),
    {
      startDate: "2024-12-04",
      endDate: "2024-12-31",
      type: "web",
      dataState: "final",
    }
  );
});

test("OAuth refresh uses client credentials and the saved refresh token", () => {
  assert.deepEqual(
    buildRefreshPayload({
      clientId: "client-id",
      clientSecret: "client-secret",
      refreshToken: "refresh-token",
    }),
    {
      client_id: "client-id",
      client_secret: "client-secret",
      refresh_token: "refresh-token",
      grant_type: "refresh_token",
    }
  );
});
