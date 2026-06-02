import { cn } from "@/lib/utils";
import { TextareaHTMLAttributes, forwardRef } from "react";

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    rows={3}
    className={cn(
      "flex w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm",
      "placeholder:text-slate-400 text-slate-900 resize-none",
      "focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";
