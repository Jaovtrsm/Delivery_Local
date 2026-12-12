import type { ReactNode } from 'react';

type PageTitleProps = { eyebrow?: string; title: string; children?: ReactNode; actions?: ReactNode };

export function PageTitle({ eyebrow, title, children, actions }: PageTitleProps) {
  return (
    <div className="page-title-row">
      <div className="page-title">
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {children}
      </div>
      {actions && <div className="page-title__actions">{actions}</div>}
    </div>
  );
}

