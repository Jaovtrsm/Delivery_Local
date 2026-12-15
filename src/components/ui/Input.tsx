import { fieldError, formatField, type Mask } from './masks';
import { useId, useState, type InputHTMLAttributes } from 'react';

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  mask?: Mask;
};

export function Input({ id, label, hint, mask, className = '', ...props }: InputProps) {
  const [error, setError] = useState('');
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;

  function validate(input: HTMLInputElement) {
    // A máscara do cliente é só de apresentação. RF07 valida também no servidor.
    const message = mask && props.required && props.name ? fieldError(mask, input.value) : '';
    input.setCustomValidity(message);
    return message || input.validationMessage;
  }
  return (
    <div className="field">
      <label className="field__label" htmlFor={inputId}>
        {label}
      </label>
      <input
        className={`input ${className}`.trim()}
        id={inputId}
        inputMode={mask === 'phone' ? 'tel' : mask ? 'numeric' : undefined}
        {...props}
        defaultValue={mask && typeof props.defaultValue === 'string' ? formatField(mask, props.defaultValue) : props.defaultValue}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? inputId + '-error' : hintId}
        onChange={event => {
          const input = event.currentTarget;
          if (mask) {
            const count = input.value.slice(0, input.selectionStart ?? input.value.length).replace(/\D/g, '').length;
            const formatted = formatField(mask, input.value);
            if (formatted !== input.value) {
              input.value = formatted;
              const caret = count ? (Array.from(formatted.matchAll(/\d/g))[count - 1]?.index ?? formatted.length - 1) + 1 : 0;
              input.setSelectionRange(caret, caret);
            }
          }
          const message = validate(input);
          if (error) setError(message);
          props.onChange?.(event);
        }}
        onBlur={event => {
          setError(validate(event.currentTarget));
          props.onBlur?.(event);
        }}
        onInvalid={event => {
          setError(validate(event.currentTarget));
          props.onInvalid?.(event);
        }}
      />
      {error && <span id={inputId + '-error'} className="field__error" role="alert">{error}</span>}
      {hint && (
        <span className="field__hint" id={hintId}>
          {hint}
        </span>
      )}
    </div>
  );
}
