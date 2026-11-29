import type { QueryClient } from "@tanstack/react-query";

import { parkingApi } from "@/lib/api/parking-api";
import { shrinkImage } from "@/lib/image/shrink-image";
import { invalidateParkingQueries } from "@/lib/query/keys";

export const MAX_EVIDENCE_PER_VIOLATION = 5;

export const evidenceKeys = {
  list: (houseCode: string, violationId: string) =>
    ["evidence", houseCode, violationId] as const,
};

export interface FailedUpload {
  file: File;
  message: string;
}

/**
 * Uploads photos one at a time so a dropped connection costs one photo, not
 * the batch. Returns the ones that did not make it, with the reason.
 */
export async function uploadEvidenceFiles(
  houseCode: string,
  violationId: string,
  files: File[],
  onProgress?: (done: number, total: number) => void,
): Promise<FailedUpload[]> {
  const failed: FailedUpload[] = [];
  for (const [index, file] of files.entries()) {
    onProgress?.(index, files.length);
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
  onProgress?.(files.length, files.length);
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
