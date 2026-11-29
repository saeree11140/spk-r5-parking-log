import type { HealthCheckResponse } from "@spk-r5-parking-log/shared-types";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { apiClient } from "@/lib/api/client";
import { APP_RELEASE } from "@/lib/app-release";

/**
 * The release this web app is. CI deploys only the side that changed, so
 * the API is named too when it runs a different release.
 */
export function AppVersion({
  linkToChangelog = false,
}: {
  linkToChangelog?: boolean;
}) {
  const health = useQuery({
    queryFn: async () =>
      (await apiClient.get<HealthCheckResponse>("/health")).data,
    queryKey: ["health"],
    retry: false,
    staleTime: Infinity,
  });
  const apiRelease = health.data?.release;
  const label = `เวอร์ชัน ${APP_RELEASE}`;

  return (
    <p className="app-version">
      {linkToChangelog ? (
        <Link title="มีอะไรใหม่" to="/changelog">
          {label}
        </Link>
      ) : (
        <span>{label}</span>
      )}
      {apiRelease && apiRelease !== APP_RELEASE ? (
        <span> · API {apiRelease}</span>
      ) : null}
    </p>
  );
}
