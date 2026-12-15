import { Link } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge';
import { Card } from '../../../components/ui/Card';
import { Icon } from '../../../components/ui/Icon';
import type { Establishment } from '../types';
import { formatBRL } from '../formatters';
import { FoodArtwork } from './FoodArtwork';

type EstablishmentCardProps = { establishment: Establishment; match?: string };

export function EstablishmentCard({ establishment, match }: EstablishmentCardProps) {
  return (
    <Card className="establishment-card">
      <Link className="establishment-card__link" to={`/estabelecimentos/${establishment.id}`}>
        <FoodArtwork kind={establishment.artwork} className="establishment-card__art" label={establishment.name} />
        <div className="establishment-card__body">
          <div className="establishment-card__eyebrow">
            <Badge tone="neutral">{establishment.categoryLabel}</Badge>
            {establishment.reviewCount > 0 && <span className="rating"><Icon name="star" size={15} /> {establishment.rating.toFixed(1)}</span>}
          </div>
          <h3>{establishment.name}</h3>
          {!establishment.open && <strong className="store-closed">Fechada · apenas consulta</strong>}
          {match && <div className="product-match">No cardápio · {match}</div>}
          {establishment.description && <p>{establishment.description}</p>}
          <div className="establishment-card__meta">
            <span>{establishment.deliveryMin}–{establishment.deliveryMax} min</span>
            <span>{establishment.distance}</span>
          </div>
          <div className="establishment-card__delivery">
            <strong>Entrega {formatBRL(establishment.deliveryFeeCents)}</strong>
            <span>Ver cardápio →</span>
          </div>
        </div>
      </Link>
    </Card>
  );
}

