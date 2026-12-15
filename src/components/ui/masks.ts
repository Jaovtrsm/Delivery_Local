export type Mask = 'document' | 'phone' | 'zip';

export function formatField(mask: Mask, value: string) {
  const digits = value.replace(/\D/g, '');
  // Preserva dados legados e excesso para correção explícita, sem truncar.
  if (/[^\d\s./()-]/.test(value) || digits.length > { phone: 11, document: 14, zip: 8 }[mask]) return value;
  if (mask === 'zip') return digits.replace(/^(\d{5})(\d)/, '$1-$2');
  if (mask === 'phone') {
    return digits.replace(/^(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{4,5})(\d{4})$/, '$1-$2');
  }
  return digits.length <= 11
    ? digits.replace(/^(\d{3})(\d)/, '$1.$2').replace(/\.(\d{3})(\d)/, '.$1.$2').replace(/(\.\d{3})(\d{1,2})$/, '$1-$2')
    : digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d*)$/, (_, a, b, c, d, e) =>
      a + '.' + b + '.' + c + '/' + d + (e ? '-' + e : ''));
}

export function fieldError(mask: Mask, value: string) {
  const digits = value.replace(/\D/g, '');
  if (mask === 'zip') return /^\d{5}-?\d{3}$/.test(value) ? '' : 'Informe os oito dígitos do CEP.';
  if (mask === 'phone') return /^[1-9]\d{9,10}$/.test(value.replace(/[ ()-]/g, '')) ? '' : 'Informe o DDD e o telefone com 10 ou 11 dígitos.';
  if (!/^(?:\d{11}|\d{14})$/.test(value.replace(/[.\s/-]/g, '')) || /^(.)\1+$/.test(digits))
    return 'Informe um CPF com 11 ou um CNPJ com 14 dígitos.';
  for (let n = digits.length - 2; n < digits.length; n++) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += Number(digits[i]) * (digits.length === 11 ? n + 1 - i : (n - i - 1) % 8 + 2);
    if ((11 - sum % 11) % 11 % 10 !== Number(digits[n])) return 'Confira os dígitos verificadores do CPF ou CNPJ.';
  }
  return '';
}
