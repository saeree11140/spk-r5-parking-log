import type { QueryClient } from "@tanstack/react-query";

import { parkingApi } from "@/lib/api/parking-api";
import { shrinkImage } from "@/lib/image/shrink-image";
import { invalidateParkingQueries } from "@/lib/query/keys";

export const evidenceKeys = {
  list: (houseCode: string, violationId: string) =>
    ["evidence", houseCode, violationId] as const,
};

export interface FailedUpload {
  file: File;
  message: string;
}

/** Shrinks and uploads photos; returns the ones that failed, with why. */
export async function uploadEvidenceFiles(
  houseCode: string,
  violationId: string,
  files: File[],
): Promise<FailedUpload[]> {
  const failed: FailedUpload[] = [];
  for (const file of files) {
    try {
      await parkingApi.uploadEvidence(
        houseCode,
        violationId,
        await shrinkImage(file),
      );
    } catch (error) {
      failed.push({
        file,
        message: error instanceof Error ? error.message : "อัปโหลดรูปไม่สำเร็จ",
      });
    }
  }
  return failed;
}

export async function invalidateEvidenceQueries(
  queryClient: QueryClient,
  houseCode: string,
  violationId: string,
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: evidenceKeys.list(houseCode, violationId),
    }),
    invalidateParkingQueries(queryClient, houseCode),
  ]);
}
