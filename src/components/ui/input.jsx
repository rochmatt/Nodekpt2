// Adapted from shadcn/ui Input (MIT).
import * as React from 'react';
import { cn } from '@/lib/utils';
const Input = React.forwardRef(({ className, type, ...props }, ref) => <input data-slot="input" type={type} className={cn('nk:flex nk:h-11 nk:w-full nk:rounded-md nk:border nk:border-solid nk:border-input nk:bg-background nk:px-3 nk:py-2 nk:text-base nk:text-foreground nk:placeholder:text-muted-foreground nk:focus-visible:outline-2 nk:focus-visible:outline-offset-2 nk:focus-visible:outline-ring nk:disabled:cursor-not-allowed nk:disabled:opacity-50 nk:md:text-sm', className)} ref={ref} {...props} />);
Input.displayName = 'Input';
function NativeSelect({ className, ...props }) { return <select data-slot="native-select" className={cn('nk:h-11 nk:max-w-full nk:rounded-md nk:border nk:border-solid nk:border-input nk:bg-background nk:px-3 nk:py-2 nk:text-sm nk:text-foreground', className)} {...props} />; }
export { Input, NativeSelect };
