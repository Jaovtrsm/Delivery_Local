import type { SVGProps } from 'react';

type FoodArtworkProps = {
  kind: string;
  className?: string;
  label?: string;
};

const svgProps: SVGProps<SVGSVGElement> = {
  viewBox: '0 0 400 280',
  preserveAspectRatio: 'xMidYMid slice',
  focusable: false,
};

function Burger() {
  return <>
    <ellipse cx="200" cy="225" rx="153" ry="24" fill="#fffdf8" />
    <ellipse cx="200" cy="229" rx="112" ry="12" fill="#e9e2d7" />
    <path d="M91 170c0-45 49-78 109-78s109 33 109 78v16H91z" fill="#e7a852" />
    <path d="M91 164c17-17 30-10 42-4 17-15 31-13 47-4 17-13 35-11 48-1 19-12 37-8 51 4 14-6 22-2 30 8v16H91z" fill="#77975a" />
    <path d="m92 183 55-22 59 25 50-22 53 20-8 27H99z" fill="#f0c94d" />
    <path d="M100 193h200v18c0 12-10 20-22 20H122c-13 0-22-8-22-20z" fill="#613b2b" />
    <path d="M102 212h196v14c0 12-11 20-24 20H127c-14 0-25-8-25-20z" fill="#e8a852" />
    <g fill="#f8df9c"><ellipse cx="152" cy="119" rx="5" ry="2.8" transform="rotate(-24 152 119)"/><ellipse cx="190" cy="109" rx="5" ry="2.8"/><ellipse cx="228" cy="116" rx="5" ry="2.8" transform="rotate(18 228 116)"/><ellipse cx="260" cy="135" rx="5" ry="2.8" transform="rotate(28 260 135)"/></g>
  </>;
}

function Pizza() {
  return <>
    <ellipse cx="200" cy="218" rx="151" ry="26" fill="#d9c8b0" opacity=".55" />
    <circle cx="200" cy="145" r="112" fill="#fffdf8" />
    <circle cx="200" cy="141" r="91" fill="#d89a4b" />
    <circle cx="200" cy="141" r="78" fill="#edc66d" />
    <circle cx="200" cy="141" r="67" fill="#c94f38" />
    <path d="M200 141 137 80M200 141l79-23M200 141l22 77M200 141l-72 48" stroke="#f4e3a1" strokeWidth="5" opacity=".8" />
    <g fill="#f8edcf"><circle cx="164" cy="116" r="12"/><circle cx="226" cy="102" r="11"/><circle cx="234" cy="162" r="12"/><circle cx="171" cy="174" r="10"/></g>
    <g fill="#54734d"><path d="m177 93 10-8-2 14-11 3z"/><path d="m244 133 12-5-6 13-11 2z"/><path d="m192 183 13-7-3 15-12 2z"/><path d="m146 142 12-8-2 14-12 2z"/></g>
  </>;
}

function Bowl({ regional = false }: { regional?: boolean }) {
  return <>
    <ellipse cx="200" cy="218" rx="141" ry="23" fill="#bdcba8" opacity=".55" />
    <ellipse cx="200" cy="142" rx="122" ry="91" fill="#fffdf8" />
    <ellipse cx="200" cy="139" rx="103" ry="72" fill={regional ? '#a54f31' : '#d5e0c2'} />
    {regional ? <>
      <path d="M111 143c12-40 52-61 89-55l-7 98c-47 10-78-7-82-43" fill="#d8ae60" />
      <path d="M194 89c47-7 88 18 95 52-6 35-42 53-94 45z" fill="#6d4735" />
      <g fill="#f1d58c"><circle cx="218" cy="113" r="8"/><circle cx="245" cy="140" r="9"/><circle cx="220" cy="163" r="7"/><circle cx="269" cy="160" r="7"/></g>
      <g fill="#6d9461"><path d="m164 111 12-9-1 15-11 2z"/><path d="m177 169 13-10-1 15-12 3z"/><path d="m256 113 12-8-2 14-11 2z"/></g>
    </> : <>
      <path d="M105 145c13-35 43-55 78-56l18 96c-43 13-82-1-96-40" fill="#79a76e" />
      <path d="M188 91c36-8 75 8 90 35l-70 62z" fill="#e5c772" />
      <path d="M214 132c32-20 61-13 79 6-10 29-31 45-64 50z" fill="#f1d65e" />
      <g fill="#d7654a"><circle cx="151" cy="116" r="10"/><circle cx="168" cy="144" r="9"/><circle cx="245" cy="109" r="9"/></g>
      <g fill="#456d4e"><circle cx="128" cy="156" r="7"/><circle cx="140" cy="171" r="6"/><circle cx="272" cy="157" r="7"/><circle cx="256" cy="175" r="6"/></g>
      <g fill="#f4ead5"><path d="m195 112 23 16-6 8-23-16z"/><path d="m185 137 24 17-6 8-24-17z"/></g>
    </>}
  </>;
}

function Fries() {
  return <>
    <ellipse cx="200" cy="220" rx="116" ry="22" fill="#d4c9b7" opacity=".6" />
    <path d="M111 117h178l-19 112H130z" fill="#cc614b" />
    <path d="m135 122 5-84 26 2 4 83M177 122l-2-98 27-1 2 99M220 122l5-84 25 3-1 82M255 122l12-70 25 5-14 68" fill="#edbd57" stroke="#fff0c4" strokeWidth="5" strokeLinejoin="round" />
    <path d="m145 151 123 2-8 47H151z" fill="#d87758" opacity=".7" />
  </>;
}

function Drink() {
  return <>
    <ellipse cx="200" cy="223" rx="93" ry="18" fill="#ccd9d0" />
    <path d="m130 79 140 0-17 139c-2 14-12 23-27 23h-53c-15 0-25-9-27-23z" fill="#e9f4ed" stroke="#fffdf8" strokeWidth="8" />
    <path d="m140 142 120 0-9 76c-2 13-10 20-24 20h-51c-14 0-22-7-24-20z" fill="#d9e99c" />
    <path d="m224 78 40-55 11 7-40 55" fill="#e26f4e" />
    <circle cx="191" cy="156" r="19" fill="#f5d66b"/><circle cx="191" cy="156" r="11" fill="#fff3bf"/>
    <circle cx="218" cy="182" r="5" fill="#fffdf8" opacity=".8"/><circle cx="173" cy="190" r="4" fill="#fffdf8" opacity=".8"/>
  </>;
}

function Bread() {
  return <>
    <ellipse cx="200" cy="218" rx="145" ry="25" fill="#d8cbb5" opacity=".65" />
    <ellipse cx="200" cy="164" rx="130" ry="61" fill="#fffdf8" />
    <g fill="#dc9e51" stroke="#c7833f" strokeWidth="3">
      <path d="M87 160c0-25 19-42 42-42s42 17 42 42v22H87z"/><path d="M159 145c0-28 21-47 45-47s45 19 45 47v37h-90z"/><path d="M239 160c0-25 18-42 40-42s39 17 39 42v22h-79z"/>
    </g>
    <g stroke="#f5d79d" strokeWidth="5" strokeLinecap="round"><path d="m110 143 10-8M131 148l10-9M183 130l11-10M209 130l10-10M260 146l9-9M280 148l8-7"/></g>
  </>;
}

function Cake() {
  return <>
    <ellipse cx="200" cy="218" rx="145" ry="23" fill="#d7cbb6" opacity=".65" />
    <path d="m98 187 103-95 106 85-104 55z" fill="#e9bc62" stroke="#c99340" strokeWidth="5" strokeLinejoin="round" />
    <path d="m98 187 105 45v-24L98 163z" fill="#d99b49" />
    <path d="m203 232 104-55v-23l-104 54z" fill="#c98043" />
    <path d="m98 163 103-95 106 85-104 55z" fill="#f0d483" stroke="#fff4cd" strokeWidth="6" strokeLinejoin="round" />
    <g fill="#a86a39"><circle cx="166" cy="131" r="5"/><circle cx="224" cy="153" r="5"/><circle cx="244" cy="135" r="4"/><circle cx="197" cy="166" r="4"/></g>
  </>;
}

export function FoodArtwork({ kind, className = '', label }: FoodArtworkProps) {
  let illustration;
  switch (kind) {
    case 'burger': illustration = <Burger />; break;
    case 'pizza': illustration = <Pizza />; break;
    case 'regional': illustration = <Bowl regional />; break;
    case 'bowl':
    case 'salad': illustration = <Bowl />; break;
    case 'fries': illustration = <Fries />; break;
    case 'drink': illustration = <Drink />; break;
    case 'bread': illustration = <Bread />; break;
    case 'cake': illustration = <Cake />; break;
    default: illustration = <Bowl />;
  }

  return (
    <div className={`food-art food-art--${kind} ${className}`.trim()} role={label ? 'img' : undefined} aria-label={label ? `${label} — ilustração demonstrativa` : undefined} aria-hidden={label ? undefined : true}>
      <svg {...svgProps} className="food-art__svg">{illustration}</svg>
      <span className="food-art__caption">Ilustração demonstrativa</span>
    </div>
  );
}

