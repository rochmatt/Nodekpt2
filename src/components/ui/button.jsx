// Adapted from shadcn/ui new-york Button (MIT): JavaScript, nk prefix, 44px targets.
import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'nk:inline-flex nk:shrink-0 nk:items-center nk:justify-center nk:gap-2 nk:rounded-md nk:border nk:border-solid nk:border-transparent nk:text-sm nk:font-semibold nk:transition-colors nk:focus-visible:outline-2 nk:focus-visible:outline-offset-2 nk:focus-visible:outline-ring nk:disabled:pointer-events-none nk:disabled:opacity-50 nk:[&_svg]:pointer-events-none nk:[&_svg]:size-4 nk:[&_svg]:shrink-0',
  { variants: {
    variant: {
      default: 'nk:bg-primary nk:text-primary-foreground nk:hover:bg-primary/90',
      destructive: 'nk:bg-destructive nk:text-white nk:hover:bg-destructive/90',
      outline: 'nk:border-input nk:bg-background nk:text-foreground nk:hover:bg-accent',
      secondary: 'nk:bg-secondary nk:text-secondary-foreground nk:hover:bg-accent',
      ghost: 'nk:bg-transparent nk:text-foreground nk:hover:bg-accent',
      link: 'nk:bg-transparent nk:text-accent-foreground nk:underline-offset-4 nk:hover:underline',
    },
    size: { default: 'nk:min-h-11 nk:px-4 nk:py-2', sm: 'nk:min-h-10 nk:max-sm:min-h-11 nk:px-3 nk:py-2 nk:text-xs', lg: 'nk:min-h-12 nk:px-6 nk:py-3', icon: 'nk:size-11 nk:p-0' },
  }, defaultVariants: { variant: 'default', size: 'default' } }
);
const Button = React.forwardRef(({ className, variant, size, asChild = false, type, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return <Comp data-slot="button" type={asChild ? type : (type || 'button')} className={cn(buttonVariants({ variant, size }), className)} ref={ref} {...props} />;
});
Button.displayName = 'Button';
export { Button, buttonVariants };
