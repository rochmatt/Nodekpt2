// Adapted from shadcn/ui Badge (MIT).
import { cn } from '@/lib/utils';
function Badge({ className, ...props }) { return <span data-slot="badge" className={cn('nk:inline-flex nk:items-center nk:gap-1.5 nk:rounded-sm nk:border nk:border-solid nk:border-border nk:bg-secondary nk:px-2 nk:py-1 nk:text-xs nk:font-medium nk:text-secondary-foreground', className)} {...props} />; }
export { Badge };
