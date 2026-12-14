import { useEffect, useRef, type ReactNode } from 'react';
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
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog ref={dialog} className="confirm-dialog" aria-labelledby="dialog-title"
      onCancel={onCancel} onMouseDown={event => {
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) onCancel();
      }}>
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
    </dialog>
  );
}
