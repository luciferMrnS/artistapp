import { createSign } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SEARCH_ANALYTICS_SCOPE =
  "https://www.googleapis.com/auth/webmasters.readonly";
const SEARCH_CONSOLE_API =
  "https://www.googleapis.com/webmasters/v3/sites";
const GITHUB_API_VERSION = "2022-11-28";
const PERIOD_DAYS = 28;
const DATA_LAG_DAYS = 3;

function addDays(date, days) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function asDateString(date) {
  return date.toISOString().slice(0, 10);
}

export function getDateRanges(now = new Date()) {
  const currentEnd = addDays(now, -DATA_LAG_DAYS);
  const currentStart = addDays(currentEnd, -(PERIOD_DAYS - 1));
  const previousEnd = addDays(currentStart, -1);
  const previousStart = addDays(previousEnd, -(PERIOD_DAYS - 1));

  return {
    current: {
      startDate: asDateString(currentStart),
      endDate: asDateString(currentEnd),
    },
    previous: {
      startDate: asDateString(previousStart),
      endDate: asDateString(previousEnd),
    },
  };
}

export function buildAggregatePayload(range) {
  return {
    startDate: range.startDate,
    endDate: range.endDate,
    type: "web",
    dataState: "final",
  };
}

function encodeBase64Url(value) {
  return Buffer.from(value).toString("base64url");
}

async function getAccessToken(credentials) {
  let serviceAccount;
  try {
    serviceAccount = JSON.parse(credentials);
  } catch {
    throw new Error("GSC_SERVICE_ACCOUNT_JSON must contain valid JSON.");
  }

  if (!serviceAccount.client_email || !serviceAccount.private_key) {
    throw new Error(
      "GSC_SERVICE_ACCOUNT_JSON must include client_email and private_key."
    );
  }

  const issuedAt = Math.floor(Date.now() / 1000);
  const header = encodeBase64Url(
    JSON.stringify({ alg: "RS256", typ: "JWT" })
  );
  const claims = encodeBase64Url(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: SEARCH_ANALYTICS_SCOPE,
      aud: TOKEN_URL,
      iat: issuedAt,
      exp: issuedAt + 3600,
    })
  );
  const signingInput = `${header}.${claims}`;
  const signer = createSign("RSA-SHA256");
  signer.update(signingInput);
  const assertion = `${signingInput}.${signer.sign(
    serviceAccount.private_key,
    "base64url"
  )}`;

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) {
    throw new Error(`Google OAuth token request failed (${response.status}).`);
  }

  const tokenResponse = await response.json();
  if (typeof tokenResponse.access_token !== "string") {
    throw new Error("Google OAuth response did not contain an access token.");
  }
  return tokenResponse.access_token;
}

function requireHttpsUrl(value, name) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid HTTPS URL.`);
  }

  if (url.protocol !== "https:") {
    throw new Error(`${name} must use HTTPS.`);
  }
  return url;
}

async function getSiteMetadata(siteUrl) {
  const response = await fetch(siteUrl, {
    headers: { "user-agent": "WeeklySeoReview/1.0" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    throw new Error(`Public site request failed (${response.status}).`);
  }

  const html = await response.text();
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch?.[1]?.trim();
  const descriptionTag = (html.match(/<meta\b[^>]*>/gi) ?? []).find((tag) =>
    /\bname\s*=\s*["']description["']/i.test(tag)
  );
  const descriptionMatch = descriptionTag?.match(
    /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i
  );
  const description =
    descriptionMatch?.[1] ?? descriptionMatch?.[2] ?? descriptionMatch?.[3];

  if (!title || !description) {
    throw new Error("Public site is missing a title or meta description.");
  }

  return {
    title: decodeHtmlEntities(title),
    description: decodeHtmlEntities(description),
  };
}

function decodeHtmlEntities(value) {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;/gi, "'")
    .replace(/&#x0*27;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

async function getAggregateMetrics(accessToken, property, range) {
  const endpoint = `${SEARCH_CONSOLE_API}/${encodeURIComponent(
    property
  )}/searchAnalytics/query`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(buildAggregatePayload(range)),
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) {
    throw new Error(
      `Search Console Analytics request failed (${response.status}).`
    );
  }

  const result = await response.json();
  const row = result.rows?.[0];
  return {
    clicks: Number(row?.clicks ?? 0),
    impressions: Number(row?.impressions ?? 0),
    ctr: row?.ctr == null ? null : Number(row.ctr),
    position: row?.position == null ? null : Number(row.position),
  };
}

function numberText(value, maximumFractionDigits = 0) {
  if (value == null || !Number.isFinite(value)) return "n/a";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits }).format(value);
}

function percentChange(current, previous) {
  if (previous === 0) return current === 0 ? "0%" : "new";
  const change = ((current - previous) / previous) * 100;
  return `${change > 0 ? "+" : ""}${numberText(change, 1)}%`;
}

function positionChange(current, previous) {
  if (current == null || previous == null) return "n/a";
  const change = current - previous;
  if (change === 0) return "no change";
  const direction = change < 0 ? "better" : "worse";
  return `${change > 0 ? "+" : ""}${numberText(change, 2)} (${direction})`;
}

function ctrChange(current, previous) {
  if (current == null || previous == null) return "n/a";
  const changeInPoints = (current - previous) * 100;
  if (changeInPoints === 0) return "no change";
  return `${changeInPoints > 0 ? "+" : ""}${numberText(changeInPoints, 2)} pp`;
}

function markdownText(value) {
  return String(value)
    .replace(/\s+/g, " ")
    .replace(/[\\`*_{}[\]()#+.!|>]/g, "\\$&");
}

function formatPeriod(range) {
  return `${range.startDate} to ${range.endDate}`;
}

export function buildIssueBody({ ranges, current, previous, metadata, siteUrl }) {
  const currentRange = formatPeriod(ranges.current);
  const previousRange = formatPeriod(ranges.previous);
  const proposedTitle = "Kendrick David | Official Music & Videos";
  const proposedDescription =
    "Discover Kendrick David's trap/pop music, official videos, releases, and artist updates. Explore the sound and visuals behind each release.";

  return `## Search performance (aggregate only)

The report uses Search Console totals only. It does not request or include search queries or page-level rows.

| Metric | Current 28 days (${currentRange}) | Previous 28 days (${previousRange}) | Change |
| --- | ---: | ---: | ---: |
| Clicks | ${numberText(current.clicks)} | ${numberText(previous.clicks)} | ${percentChange(current.clicks, previous.clicks)} |
| Impressions | ${numberText(current.impressions)} | ${numberText(previous.impressions)} | ${percentChange(current.impressions, previous.impressions)} |
| Average CTR | ${current.ctr == null ? "n/a" : `${numberText(current.ctr * 100, 2)}%`} | ${previous.ctr == null ? "n/a" : `${numberText(previous.ctr * 100, 2)}%`} | ${ctrChange(current.ctr, previous.ctr)} |
| Average position | ${numberText(current.position, 2)} | ${numberText(previous.position, 2)} | ${positionChange(current.position, previous.position)} |

## Metadata draft for review (not published)

Public page: ${siteUrl}

Current title: ${markdownText(metadata.title)}

Current description: ${markdownText(metadata.description)}

Proposed title: ${markdownText(proposedTitle)}

Proposed description: ${markdownText(proposedDescription)}

Please verify the draft still reflects the artist's current releases and positioning before making any change. If approved, update the landing page metadata in \`src/app/(landing)/page.tsx\` through a reviewed pull request. This workflow never changes or deploys site content.

---
Generated automatically from aggregate-only Search Console data. Rankings are not guaranteed.`;
}

function getWeekStart(now = new Date()) {
  const monday = new Date(now);
  const daysSinceMonday = (monday.getUTCDay() + 6) % 7;
  monday.setUTCDate(monday.getUTCDate() - daysSinceMonday);
  return asDateString(monday);
}

async function githubRequest(url, token, method = "GET", body) {
  const response = await fetch(url, {
    method,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      "x-github-api-version": GITHUB_API_VERSION,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    throw new Error(`GitHub issue request failed (${response.status}).`);
  }
  return response.status === 204 ? null : response.json();
}

async function upsertIssue(title, body, token, repository) {
  const [owner, repo] = repository.split("/");
  if (!owner || !repo || repository.split("/").length !== 2) {
    throw new Error("GITHUB_REPOSITORY must be in owner/repository format.");
  }

  const apiBase = `https://api.github.com/repos/${encodeURIComponent(
    owner
  )}/${encodeURIComponent(repo)}`;
  const existingIssues = await githubRequest(
    `${apiBase}/issues?state=open&per_page=100`,
    token
  );
  const existing = existingIssues.find(
    (issue) => !issue.pull_request && issue.title === title
  );

  if (existing) {
    await githubRequest(
      `${apiBase}/issues/${existing.number}`,
      token,
      "PATCH",
      { body }
    );
    return "updated";
  }

  await githubRequest(`${apiBase}/issues`, token, "POST", { title, body });
  return "created";
}

async function main() {
  const credentials = process.env.GSC_SERVICE_ACCOUNT_JSON;
  const property = process.env.GSC_SITE_URL;
  const siteUrlValue = process.env.SEO_SITE_URL;
  const githubToken = process.env.GITHUB_TOKEN;
  const repository = process.env.GITHUB_REPOSITORY;

  if (!credentials || !property || !siteUrlValue || !githubToken || !repository) {
    throw new Error(
      "Set GSC_SERVICE_ACCOUNT_JSON, GSC_SITE_URL, SEO_SITE_URL, GITHUB_TOKEN, and GITHUB_REPOSITORY."
    );
  }
  if (property.startsWith("sc-domain:")) {
    if (!/^sc-domain:[a-z0-9.-]+$/i.test(property)) {
      throw new Error(
        "GSC_SITE_URL must be a domain property such as sc-domain:example.com."
      );
    }
  } else {
    requireHttpsUrl(property, "GSC_SITE_URL");
  }

  const siteUrl = requireHttpsUrl(siteUrlValue, "SEO_SITE_URL").origin;
  const ranges = getDateRanges();
  const accessToken = await getAccessToken(credentials);
  const [current, previous, metadata] = await Promise.all([
    getAggregateMetrics(accessToken, property, ranges.current),
    getAggregateMetrics(accessToken, property, ranges.previous),
    getSiteMetadata(siteUrl),
  ]);
  const issueTitle = `Weekly SEO review draft - ${getWeekStart()}`;
  const issueBody = buildIssueBody({
    ranges,
    current,
    previous,
    metadata,
    siteUrl,
  });
  const result = await upsertIssue(
    issueTitle,
    issueBody,
    githubToken,
    repository
  );

  console.log(`Weekly SEO review issue ${result}: ${issueTitle}`);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
