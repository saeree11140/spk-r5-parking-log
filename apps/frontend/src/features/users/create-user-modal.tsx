import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Modal } from "@/components/ui/modal";
import { usersApi } from "@/lib/api/users-api";
import {
  createUserSchema,
  type CreateUserFormInput,
  type CreateUserFormValues,
} from "@/lib/forms/user-schemas";
import { userKeys } from "@/lib/query/keys";
import { roleLabels } from "@/lib/role-labels";

import { TemporaryPasswordField } from "./temporary-password-field";

export function CreateUserModal({
  onClose,
  onSaved,
  open,
}: {
  onClose: () => void;
  onSaved: (message: string) => void;
  open: boolean;
}) {
  const queryClient = useQueryClient();
  const form = useForm<CreateUserFormInput, unknown, CreateUserFormValues>({
    defaultValues: {
      displayName: "",
      role: "STAFF",
      temporaryPassword: "",
      username: "",
    },
    resolver: zodResolver(createUserSchema),
  });
  const mutation = useMutation({
    mutationFn: usersApi.create,
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: userKeys.all });
      form.reset();
      onSaved(`สร้างผู้ใช้ ${created.username} แล้ว`);
      onClose();
    },
  });

  function close() {
    if (mutation.isPending) return;
    mutation.reset();
    form.reset();
    onClose();
  }

  return (
    <Modal
      dirty={form.formState.isDirty}
      footer={
        <>
          <Button disabled={mutation.isPending} onClick={close}>
            ยกเลิก
          </Button>
          <Button
            disabled={mutation.isPending}
            form="create-user-form"
            type="submit"
            variant="primary"
          >
            {mutation.isPending ? "กำลังสร้าง..." : "สร้างผู้ใช้"}
          </Button>
        </>
      }
      initialFocus='input[name="username"]'
      onClose={close}
      open={open}
      pending={mutation.isPending}
      title="สร้างผู้ใช้"
    >
      <form
        className="form-stack"
        id="create-user-form"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <FormField
          error={form.formState.errors.username?.message}
          label="ชื่อผู้ใช้"
        >
          {(control) => (
            <input
              {...control}
              autoComplete="off"
              {...form.register("username")}
            />
          )}
        </FormField>
        <FormField
          error={form.formState.errors.displayName?.message}
          label="ชื่อที่แสดง"
        >
          {(control) => (
            <input
              {...control}
              autoComplete="name"
              {...form.register("displayName")}
            />
          )}
        </FormField>
        <label className="select-field">
          <span>สิทธิ์</span>
          <select {...form.register("role")}>
            <option value="STAFF">{roleLabels.STAFF}</option>
            <option value="ADMIN">{roleLabels.ADMIN}</option>
          </select>
        </label>
        <TemporaryPasswordField
          registration={form.register("temporaryPassword")}
          error={form.formState.errors.temporaryPassword?.message}
        />
        {mutation.isError ? (
          <p className="form-error" role="alert">
            {mutation.error instanceof Error
              ? mutation.error.message
              : "สร้างผู้ใช้ไม่สำเร็จ"}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
