import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Container } from '../../components/ui/Container';
import { EmptyState } from '../../components/ui/EmptyState';
import { Header } from '../../components/ui/Header';
import { Input } from '../../components/ui/Input';
import { Loading } from '../../components/ui/Loading';
import mark from '../../assets/brand/mark.svg';

const colors = [
  { name: 'Principal', value: '#D9362B', className: 'swatch--primary' },
  { name: 'Texto principal', value: '#202A25', className: 'swatch--text' },
  { name: 'Texto secundário', value: '#69736D', className: 'swatch--muted' },
  { name: 'Sucesso', value: '#E8F3E9', className: 'swatch--success' },
  { name: 'Fundo', value: '#FAFAF7', className: 'swatch--background' },
];

export function DesignSystemPage() {
  return (
    <>
      <Header
        links={[
          { label: 'Identidade', href: '#identidade' },
          { label: 'Componentes', href: '#componentes' },
        ]}
      />
      <main>
        <section className="hero" id="identidade">
          <Container>
            <div className="hero__content">
              <Badge tone="success">Fundação visual · Etapa 1</Badge>
              <h1>O Pertô começa por aqui.</h1>
              <p className="hero__description">
                Uma base visual simples e consistente para conectar o comércio
                local ao seu bairro.
              </p>
              <div className="hero__actions">
                <Button>Botão principal</Button>
                <Button variant="secondary">Botão secundário</Button>
              </div>
              <p className="hero__note">
                Tela de validação da identidade e dos componentes básicos.
              </p>
            </div>
            <div className="hero__brand-panel" aria-label="Marca Pertô">
              <img src={mark} alt="" />
              <span>pertô</span>
              <p>Seu bairro, à sua mesa.</p>
            </div>
          </Container>
        </section>

        <Container className="page-content">
          <section aria-labelledby="colors-title" className="section-block">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Identidade</p>
                <h2 id="colors-title">Cores da marca</h2>
              </div>
              <p>Paleta oficial do Pertô</p>
            </div>
            <div className="color-grid">
              {colors.map((color) => (
                <Card className="color-card" key={color.name}>
                  <div
                    className={`color-card__swatch ${color.className}`}
                    aria-label={`${color.name}: ${color.value}`}
                  />
                  <div className="color-card__meta">
                    <strong>{color.name}</strong>
                    <code>{color.value}</code>
                  </div>
                </Card>
              ))}
            </div>
          </section>

          <section aria-labelledby="components-title" className="section-block" id="componentes">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Biblioteca inicial</p>
                <h2 id="components-title">Componentes básicos</h2>
              </div>
              <p>Peças reutilizáveis para as áreas do sistema</p>
            </div>

            <div className="component-grid">
              <Card className="showcase-card">
                <div className="showcase-card__heading">
                  <h3>Botões</h3>
                  <span>Button</span>
                </div>
                <div className="showcase-card__content showcase-card__content--wrap">
                  <Button>Continuar</Button>
                  <Button variant="secondary">Ver detalhes</Button>
                  <Button variant="quiet">Ação discreta</Button>
                </div>
              </Card>

              <Card className="showcase-card">
                <div className="showcase-card__heading">
                  <h3>Campo de texto</h3>
                  <span>Input</span>
                </div>
                <Input
                  label="Seu e-mail de demonstração"
                  placeholder="voce@exemplo.com"
                  hint="Campo visual; não envia dados."
                  type="email"
                />
              </Card>

              <Card className="showcase-card">
                <div className="showcase-card__heading">
                  <h3>Etiquetas</h3>
                  <span>Badge</span>
                </div>
                <div className="showcase-card__content showcase-card__content--wrap">
                  <Badge tone="accent">Destaque local</Badge>
                  <Badge tone="success">Disponível</Badge>
                  <Badge>Informativo</Badge>
                </div>
              </Card>

              <Card className="showcase-card">
                <div className="showcase-card__heading">
                  <h3>Carregamento</h3>
                  <span>Loading</span>
                </div>
                <Loading label="Preparando a experiência" />
              </Card>

              <Card className="showcase-card showcase-card--wide">
                <div className="showcase-card__heading">
                  <h3>Estado vazio</h3>
                  <span>EmptyState</span>
                </div>
                <EmptyState
                  title="Tudo pronto para começar."
                  description="Quando houver conteúdo nesta área, ele aparecerá por aqui."
                  action={<Button variant="secondary">Explorar a tela</Button>}
                />
              </Card>
            </div>
          </section>

          <footer className="page-footer">
            <span>Pertô</span>
            <span>Fundação do front-end · Etapa 1</span>
          </footer>
        </Container>
      </main>
    </>
  );
}
