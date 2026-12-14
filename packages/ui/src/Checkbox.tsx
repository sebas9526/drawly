import { forwardRef } from 'react';

import { cn } from '@drawly/utils';

export interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: React.ReactNode;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { className, label, id, ...props },
  ref,
) {
  return (
    <label className="text-text-primary flex items-start gap-2 text-sm">
      <input
        ref={ref}
        id={id}
        type="checkbox"
        className={cn('accent-primary border-border mt-0.5 h-4 w-4 shrink-0 rounded', className)}
        {...props}
      />
      {label}
    </label>
  );
});
