import type { ComponentProps, ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface FormFieldProps extends Omit<ComponentProps<typeof Input>, "children"> {
  id: string;
  label: string;
  children?: ReactNode;
}

export function FormField({ id, label, children, ...props }: FormFieldProps) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children ?? <Input id={id} {...props} />}
    </div>
  );
}
