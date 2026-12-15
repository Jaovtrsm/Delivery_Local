import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatField, fieldError } from '../src/components/ui/masks.ts';

test('RF07 · digitação, colagem e troca entre CPF e CNPJ', () => {
  for (const [digits, expected] of [['52998224725','529.982.247-25'], ['11222333000181','11.222.333/0001-81']]) {
    const typed = Array.from(digits).reduce((v, d) => formatField('document', v + d), '');
    assert.equal(typed, expected);
    assert.equal(formatField('document', expected), expected);
    assert.equal(fieldError('document', typed), '');
    assert.ok(fieldError('document', typed.slice(0, -1) + '0'));
  }
  assert.ok(fieldError('document', '00000000000'));
});

test('RF01, RF04 e RF07 · formatos adaptativos sem truncar valores legados', () => {
  for (const [key, value, expected] of [['zip','00000000','00000-000'], ['phone','8800000000','(88) 0000-0000'],
    ['phone','88900000000','(88) 90000-0000'], ['phone','+55 88 90000-0000','+55 88 90000-0000'],
    ['zip','legado','legado'], ['phone','',''], ['zip','123456789','123456789']])
    assert.equal(formatField(key,value),expected);
  assert.ok(fieldError('phone','(00) 0000-0000'));
  assert.ok(fieldError('zip','1234'));
});
