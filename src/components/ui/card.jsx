// Adapted from shadcn/ui Card (MIT), retaining composable native elements.
import { cn } from '@/lib/utils';
function Card({ className, ...props }) {
  return <div data-slot="card" className={cn('nk:rounded-lg nk:border nk:border-solid nk:border-border nk:bg-card nk:text-card-foreground nk:shadow-xs', className)} {...props} />;
}
function CardHeader({ className, ...props }) { return <div data-slot="card-header" className={cn('nk:flex nk:flex-col nk:gap-2 nk:p-6', className)} {...props} />; }
function CardTitle({ className, ...props }) { return <h2 data-slot="card-title" className={cn('nk:text-lg nk:font-semibold nk:leading-tight', className)} {...props} />; }
function CardDescription({ className, ...props }) { return <p data-slot="card-description" className={cn('nk:text-sm nk:text-muted-foreground', className)} {...props} />; }
function CardContent({ className, ...props }) { return <div data-slot="card-content" className={cn('nk:p-6 nk:pt-0', className)} {...props} />; }
function CardFooter({ className, ...props }) { return <div data-slot="card-footer" className={cn('nk:flex nk:items-center nk:p-6 nk:pt-0', className)} {...props} />; }
export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter };
