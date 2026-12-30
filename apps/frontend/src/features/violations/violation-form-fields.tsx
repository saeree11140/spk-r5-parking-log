import type { ViolationCategorySummary } from "@spk-r5-parking-log/shared-types";
import { Controller, type UseFormReturn } from "react-hook-form";

import { DateTimePickerField } from "@/components/ui/date-time-picker";
import { FormField } from "@/components/ui/form-field";
import type {
  CreateViolationFormInput,
  CreateViolationFormValues,
} from "@/lib/forms/schemas";

interface ViolationFormFieldsProps {
  form: UseFormReturn<
    CreateViolationFormInput,
    unknown,
    CreateViolationFormValues
  >;
  pending: boolean;
  maximumOccurredAt: string;
  category:
    | { kind: "select"; options: ViolationCategorySummary[] | undefined }
    | { kind: "fixed"; value: ViolationCategorySummary };
}

export function ViolationFormFields({
  form,
  pending,
  maximumOccurredAt,
  category,
}: ViolationFormFieldsProps) {
  return (
    <>
      {category.kind === "select" ? (
        <FormField
          className="select-field"
          error={form.formState.errors.categoryId?.message}
          label="หมวด"
        >
          {(control) => (
            <select
              {...control}
              disabled={pending || category.options === undefined}
              {...form.register("categoryId")}
            >
              <option value="">
                {category.options === undefined
                  ? "กำลังโหลดหมวด..."
                  : "เลือกหมวด"}
              </option>
              {category.options?.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          )}
        </FormField>
      ) : (
        <div className="form-field">
          <span>หมวด</span>
          <strong>{category.value.name}</strong>
        </div>
      )}
      <Controller
        control={form.control}
        name="occurredAt"
        render={({ field, fieldState }) => (
          <DateTimePickerField
            ref={field.ref}
            disabled={pending}
            error={fieldState.error?.message}
            label="วันเวลาเกิดเหตุ"
            maxValue={maximumOccurredAt}
            name={field.name}
            onBlur={field.onBlur}
            onChange={field.onChange}
            value={field.value}
          />
        )}
      />
      <FormField error={form.formState.errors.note?.message} label="หมายเหตุ">
        {(control) => (
          <textarea
            {...control}
            maxLength={1_001}
            placeholder="รายละเอียดเพิ่มเติม (ถ้ามี)"
            rows={4}
            {...form.register("note")}
          />
        )}
      </FormField>
    </>
  );
}
