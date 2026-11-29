import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/lib/api/client";
import { APP_RELEASE } from "@/lib/app-release";
import { renderWithQueryClient } from "@/test/render";

import { AppVersion } from "./app-version";

function healthReturns(release: string) {
  vi.spyOn(apiClient, "get").mockResolvedValue({
    data: {
      release,
      service: "spk-r5-parking-log-api",
      status: "ok",
      version: "dev",
    },
  });
}

afterEach(() => vi.restoreAllMocks());

describe("AppVersion", () => {
  it("shows one number when web and API run the same release", async () => {
    healthReturns(APP_RELEASE);

    renderWithQueryClient(<AppVersion />);

    expect(
      await screen.findByText(`เวอร์ชัน ${APP_RELEASE}`),
    ).toBeInTheDocument();
    await vi.waitFor(() =>
      expect(apiClient.get).toHaveBeenCalledWith("/health"),
    );
    expect(screen.queryByText(/API/)).not.toBeInTheDocument();
  });

  it("names the API release when it differs", async () => {
    healthReturns("0.9.0");

    renderWithQueryClient(<AppVersion />);

    expect(await screen.findByText("· API 0.9.0")).toBeInTheDocument();
  });

  it("still shows the web release when health does not answer", async () => {
    vi.spyOn(apiClient, "get").mockRejectedValue(new Error("offline"));

    renderWithQueryClient(<AppVersion />);

    expect(screen.getByText(`เวอร์ชัน ${APP_RELEASE}`)).toBeInTheDocument();
  });
});
