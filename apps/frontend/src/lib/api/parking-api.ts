import type {
  CancelViolationInput,
  CreateViolationInput,
  EvidenceResponse,
  HouseDetail,
  HouseSummary,
  MarkFinePaidInput,
  MarkFinePaidResponse,
  UpdateViolationInput,
  ViolationCategoryInput,
  ViolationCategorySummary,
  ViolationMutationResponse,
} from "@spk-r5-parking-log/shared-types";

import { apiClient } from "./client";

function encodePath(value: string): string {
  return encodeURIComponent(value);
}

function evidencePath(houseCode: string, violationId: string): string {
  return `/houses/${encodePath(houseCode)}/violations/${encodePath(
    violationId,
  )}/evidence`;
}

export const parkingApi = {
  async getHouses(): Promise<HouseSummary[]> {
    const response = await apiClient.get<HouseSummary[]>("/houses");
    return response.data;
  },

  async getHouse(houseCode: string): Promise<HouseDetail> {
    const response = await apiClient.get<HouseDetail>(
      `/houses/${encodePath(houseCode)}`,
    );
    return response.data;
  },

  async getViolationCategories(): Promise<ViolationCategorySummary[]> {
    const response = await apiClient.get<ViolationCategorySummary[]>(
      "/violation-categories",
    );
    return response.data;
  },

  async createViolationCategory(
    input: ViolationCategoryInput,
  ): Promise<ViolationCategorySummary> {
    const response = await apiClient.post<ViolationCategorySummary>(
      "/violation-categories",
      input,
    );
    return response.data;
  },

  async renameViolationCategory(
    categoryId: string,
    input: ViolationCategoryInput,
  ): Promise<ViolationCategorySummary> {
    const response = await apiClient.patch<ViolationCategorySummary>(
      `/violation-categories/${encodePath(categoryId)}`,
      input,
    );
    return response.data;
  },

  async activateViolationCategory(
    categoryId: string,
  ): Promise<ViolationCategorySummary> {
    const response = await apiClient.post<ViolationCategorySummary>(
      `/violation-categories/${encodePath(categoryId)}/activate`,
    );
    return response.data;
  },

  async deactivateViolationCategory(
    categoryId: string,
  ): Promise<ViolationCategorySummary> {
    const response = await apiClient.post<ViolationCategorySummary>(
      `/violation-categories/${encodePath(categoryId)}/deactivate`,
    );
    return response.data;
  },

  async createViolation(
    houseCode: string,
    input: CreateViolationInput,
  ): Promise<ViolationMutationResponse> {
    const response = await apiClient.post<ViolationMutationResponse>(
      `/houses/${encodePath(houseCode)}/violations`,
      input,
    );
    return response.data;
  },

  async updateViolation(
    houseCode: string,
    violationId: string,
    input: UpdateViolationInput,
  ): Promise<ViolationMutationResponse> {
    const response = await apiClient.patch<ViolationMutationResponse>(
      `/houses/${encodePath(houseCode)}/violations/${encodePath(violationId)}`,
      input,
    );
    return response.data;
  },

  async cancelViolation(
    houseCode: string,
    violationId: string,
    input: CancelViolationInput,
  ): Promise<ViolationMutationResponse> {
    const response = await apiClient.post<ViolationMutationResponse>(
      `/houses/${encodePath(houseCode)}/violations/${encodePath(
        violationId,
      )}/cancel`,
      input,
    );
    return response.data;
  },

  async listEvidence(
    houseCode: string,
    violationId: string,
  ): Promise<EvidenceResponse[]> {
    const response = await apiClient.get<EvidenceResponse[]>(
      evidencePath(houseCode, violationId),
    );
    return response.data;
  },

  async uploadEvidence(
    houseCode: string,
    violationId: string,
    image: Blob,
  ): Promise<EvidenceResponse> {
    const form = new FormData();
    form.append("file", image, "photo.jpg");
    const response = await apiClient.post<EvidenceResponse>(
      evidencePath(houseCode, violationId),
      form,
      {
        // The client defaults to JSON, which would turn the FormData into
        // `{"file":{}}`. Naming multipart keeps it as is; the browser then
        // fills in the boundary itself.
        headers: { "Content-Type": "multipart/form-data" },
        // Phones on a weak signal need longer than the JSON default.
        timeout: 60_000,
      },
    );
    return response.data;
  },

  async deleteEvidence(
    houseCode: string,
    violationId: string,
    evidenceId: string,
  ): Promise<void> {
    await apiClient.delete(
      `${evidencePath(houseCode, violationId)}/${encodePath(evidenceId)}`,
    );
  },

  async markFinePaid(
    houseCode: string,
    violationId: string,
    input: MarkFinePaidInput,
  ): Promise<MarkFinePaidResponse> {
    const response = await apiClient.post<MarkFinePaidResponse>(
      `/houses/${encodePath(houseCode)}/violations/${encodePath(
        violationId,
      )}/mark-paid`,
      input,
    );
    return response.data;
  },
};
