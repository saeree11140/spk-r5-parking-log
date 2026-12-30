import type { UseFormRegisterReturn } from "react-hook-form";

import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/password-input";

interface TemporaryPasswordFieldProps {
  registration: UseFormRegisterReturn<"temporaryPassword">;
  error?: string;
}

export function TemporaryPasswordField({
  registration,
  error,
}: TemporaryPasswordFieldProps) {
  return (
    <FormField error={error} label="รหัสผ่านชั่วคราว">
      {(control) => (
        <PasswordInput
          {...control}
          autoComplete="new-password"
          {...registration}
        />
      )}
    </FormField>
  );
}
