import { useLayoutEffect, useRef, type ReactNode } from 'react';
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
  useLayoutEffect(() => {
    const element = dialog.current!;
    const trigger = document.activeElement;
    element.showModal();
    element.querySelector<HTMLButtonElement>('.button--secondary')?.focus();
    return () => {
      element.close();
      queueMicrotask(() => {
        if (document.querySelector('dialog[open]')) return;
        if (trigger instanceof HTMLElement && trigger.isConnected && !trigger.matches(':disabled, body')) {
          trigger.focus();
          if (document.activeElement === trigger) return;
        }
        const fallback = document.querySelector<HTMLElement>('main h1, main');
        if (fallback) {
          fallback.tabIndex = -1;
          fallback.focus();
        }
      });
    };
  }, []);

  return (
    <dialog ref={dialog} className="confirm-dialog" aria-labelledby="dialog-title"
      aria-describedby="dialog-description"
      onCancel={event => { event.preventDefault(); onCancel(); }}
      onKeyDown={event => {
        if (event.key !== 'Tab') return;
        const actions = event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled');
        const first = actions[0], last = actions[actions.length - 1];
        if (event.shiftKey ? event.target === first : event.target === last) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }}
      onMouseDown={event => {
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
        <div id="dialog-description" className="confirm-dialog__description">{description}</div>
        <div className="confirm-dialog__actions">
          <Button type="button" variant="secondary" onClick={onCancel}>{cancelLabel}</Button>
          <Button type="button" variant={destructive ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
    </dialog>
  );
}
