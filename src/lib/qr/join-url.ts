import { siteConfig } from "@/config/routes";

export type BranchJoinUrlParams = {
  businessSlug: string;
  branchSlug: string;
  queueSlug: string;
  baseUrl?: string;
};

/** Builds a public join URL: /join/{branchSlug}?b={businessSlug}&queue={queueSlug} */
export function buildBranchJoinUrl(params: BranchJoinUrlParams): string {
  const base = (params.baseUrl ?? siteConfig.url).replace(/\/$/, "");
  const path = `/join/${encodeURIComponent(params.branchSlug)}`;
  const search = new URLSearchParams({
    b: params.businessSlug,
    queue: params.queueSlug,
  });
  return `${base}${path}?${search.toString()}`;
}

export function buildBranchJoinPath(params: Omit<BranchJoinUrlParams, "baseUrl">): string {
  const search = new URLSearchParams({
    b: params.businessSlug,
    queue: params.queueSlug,
  });
  return `/join/${encodeURIComponent(params.branchSlug)}?${search.toString()}`;
}
