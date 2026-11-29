import { createFileRoute } from "@tanstack/react-router";

import { ChangelogPage } from "@/features/changelog/changelog-page";

export const Route = createFileRoute("/_authenticated/changelog")({
  component: ChangelogPage,
});
