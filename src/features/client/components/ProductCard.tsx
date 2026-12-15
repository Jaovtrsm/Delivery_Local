import { Link } from 'react-router-dom';
import { Card } from '../../../components/ui/Card';
import { formatBRL } from '../formatters';
import type { Product } from '../types';
import { FoodArtwork } from './FoodArtwork';

export function ProductCard({ product, open }: { product: Product; open: boolean }) {
  const content = (
    <>
      <FoodArtwork kind={product.artwork} className="product-card__art" label={product.name} />
      <div className="product-card__copy">
        <div className="product-card__title-line">
          <h3>{product.name}</h3>
          {open && product.available && <span className="product-card__plus" aria-hidden="true">+</span>}
        </div>
        <p>{product.description}</p>
        <strong>{formatBRL(product.priceCents)}</strong>
        {!product.available && <span className="product-card__unavailable">Indisponível</span>}
      </div>
    </>
  );

  return (
    <Card className={`product-card ${!product.available ? 'product-card--unavailable' : ''}`}>
      {product.available
        ? <Link className="product-card__link" to={`/produtos/${product.id}`}>{content}</Link>
        : <div className="product-card__link" aria-disabled="true">{content}</div>}
    </Card>
  );
}

