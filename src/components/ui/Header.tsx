import { Link } from 'react-router-dom';
import logo from '../../assets/brand/logo.svg';

type HeaderLink = {
  label: string;
  href: string;
};

type HeaderProps = {
  links?: HeaderLink[];
  brandTo?: string;
};

export function Header({ links = [], brandTo = '/' }: HeaderProps) {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link className="site-header__brand" to={brandTo} aria-label="Pertô — início">
          <img src={logo} alt="Pertô" width="172" height="48" />
        </Link>
        {links.length > 0 && (
          <nav aria-label="Navegação principal" className="site-header__nav">
            {links.map((link) => (
              <a href={link.href} key={link.href}>
                {link.label}
              </a>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
