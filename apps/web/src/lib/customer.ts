import { normalizeBrazilianMobile } from '@barbershop/core';

export const NAME_MIN = 2;
export const NAME_MAX = 60;
export const NOTES_MAX = 280;
const PHONE_DIGITS = 11;

export interface CustomerErrors {
  name?: 'NAME';
  phone?: 'PHONE';
}

/** Aplica a máscara de celular "(11) 9 8765-4321" enquanto o cliente digita (até 11 dígitos). */
export function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, PHONE_DIGITS);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  const area = `(${digits.slice(0, 2)}) ${digits.slice(2, 3)}`;
  if (digits.length <= 3) return area;
  if (digits.length <= 7) return `${area} ${digits.slice(3)}`;
  return `${area} ${digits.slice(3, 7)}-${digits.slice(7)}`;
}

/** Valida nome e celular com as mesmas regras da API (nome 2–60 caracteres, celular brasileiro). */
export function validateCustomer(input: { name: string; phone: string }): CustomerErrors {
  const errors: CustomerErrors = {};
  const name = input.name.trim();
  if (name.length < NAME_MIN || name.length > NAME_MAX) errors.name = 'NAME';
  if (normalizeBrazilianMobile(input.phone) === null) errors.phone = 'PHONE';
  return errors;
}
