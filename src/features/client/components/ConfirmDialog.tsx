import { useEffect, type ReactNode } from 'react';
import { Button } from '../../../components/ui/Button';
import { Icon } from '../../../components/ui/Icon';

type ConfirmDialogProps = {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
};

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = 'Voltar',
  onConfirm,
  onCancel,
  destructive = false,
}: ConfirmDialogProps) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onCancel();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
      <section
        aria-labelledby="dialog-title"
        aria-modal="true"
        className="confirm-dialog"
        role="dialog"
      >
        <button className="icon-button confirm-dialog__close" onClick={onCancel} aria-label="Fechar">
          <Icon name="close" />
        </button>
        <div className="confirm-dialog__mark" aria-hidden="true">
          <Icon name={destructive ? 'close' : 'bag'} size={23} />
        </div>
        <h2 id="dialog-title">{title}</h2>
        <div className="confirm-dialog__description">{description}</div>
        <div className="confirm-dialog__actions">
          <Button variant="secondary" onClick={onCancel}>{cancelLabel}</Button>
          <Button variant={destructive ? 'quiet' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </section>
    </div>
  );
}
