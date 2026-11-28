import type { HTMLAttributes, ReactNode } from 'react';

type ContainerProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  width?: 'reading' | 'wide';
};

export function Container({
  children,
  className = '',
  width = 'wide',
  ...props
}: ContainerProps) {
  return (
    <div
      className={`container container--${width} ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  );
}
