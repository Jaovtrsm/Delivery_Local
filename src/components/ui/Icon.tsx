import type { SVGProps } from 'react';

export type IconName = 'home' | 'search' | 'bag' | 'user' | 'heart' | 'back' | 'plus' | 'minus' | 'close' | 'orders' | 'pin' | 'bell' | 'check' | 'filter' | 'star' | 'clock' | 'arrow' | 'refresh' | 'edit' | 'trash' | 'leaf';

const iconPaths: Record<IconName, string> = {
  home: 'M3 10.8 12 3l9 7.8v9.7a1.5 1.5 0 0 1-1.5 1.5h-5v-6.5h-5V22h-5A1.5 1.5 0 0 1 3 20.5z',
  search: 'M10.8 18.5a7.7 7.7 0 1 1 5.45-2.25 7.65 7.65 0 0 1-5.45 2.25ZM16.5 16.5 22 22',
  bag: 'M5 8h14l1 13H4L5 8Zm4 0V6a3 3 0 0 1 6 0v2',
  user: 'M20 21a8 8 0 0 0-16 0M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  heart: 'M20.8 8.8c0 5.3-8.8 11-8.8 11s-8.8-5.7-8.8-11A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 8.8 2.6Z',
  back: 'm15 18-6-6 6-6M9 12h12',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'm6 6 12 12M18 6 6 18',
  orders: 'M6 4h12v17l-6-3-6 3V4Zm3 5h6M9 12h6',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Zm-4 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  bell: 'M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4',
  check: 'm5 12 4 4L19 6',
  filter: 'M4 5h16M7 12h10m-7 7h4',
  star: 'm12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.9L12 3Z',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-16v6l4 2',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  refresh: 'M20 7v5h-5M4 17v-5h5m-4 3a8 8 0 0 0 13 2l2-2M4 9l2-2a8 8 0 0 1 13 2',
  edit: 'm4 20 4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Zm10-12 3 3',
  trash: 'M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3',
  leaf: 'M20 4c-8 0-14 3-14 10a6 6 0 0 0 6 6c7 0 8-8 8-16ZM4 21c2-5 6-8 12-11',
};

type IconProps = SVGProps<SVGSVGElement> & {
  name: IconName;
  size?: number;
};

export function Icon({ name, size = 20, ...props }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d={iconPaths[name]} />
    </svg>
  );
}
