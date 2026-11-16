import { Badge } from '@/components/ui/badge';
export default function PageHeading({ eyebrow, title, description, actions }) {
  return <div data-ui-refresh="page-heading" className="nk:mb-6 nk:flex nk:flex-wrap nk:items-end nk:justify-between nk:gap-4">
    <div className="nk:min-w-0 nk:max-w-2xl">
      {eyebrow && <Badge className="nk:mb-3 nk:bg-accent nk:text-accent-foreground nk:border-transparent">{eyebrow}</Badge>}
      <h1 className="nk:text-3xl nk:font-bold nk:tracking-tight nk:leading-tight nk:text-foreground nk:md:text-4xl">{title}</h1>
      {description && <p className="nk:mt-3 nk:text-sm nk:leading-relaxed nk:text-muted-foreground">{description}</p>}
    </div>
    {actions && <div className="nk:flex nk:flex-wrap nk:items-center nk:gap-2">{actions}</div>}
  </div>;
}
