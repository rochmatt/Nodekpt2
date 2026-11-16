// Adapted from shadcn/ui Table (MIT).
import { cn } from '@/lib/utils';
function Table({ className, ...props }) { return <div data-slot="table-container" className="nk:relative nk:w-full nk:overflow-x-auto"><table data-slot="table" className={cn('nk:w-full nk:border-collapse nk:text-sm', className)} {...props} /></div>; }
function TableHeader({ className, ...props }) { return <thead className={cn('nk:bg-muted', className)} {...props} />; }
function TableBody(props) { return <tbody {...props} />; }
function TableRow({ className, ...props }) { return <tr className={cn('nk:border-0 nk:border-b nk:border-solid nk:border-border nk:hover:bg-muted/50', className)} {...props} />; }
function TableHead({ className, ...props }) { return <th className={cn('nk:px-4 nk:py-3 nk:text-left nk:text-xs nk:font-semibold nk:text-muted-foreground', className)} {...props} />; }
function TableCell({ className, ...props }) { return <td className={cn('nk:px-4 nk:py-4 nk:align-middle', className)} {...props} />; }
export { Table, TableHeader, TableBody, TableRow, TableHead, TableCell };
