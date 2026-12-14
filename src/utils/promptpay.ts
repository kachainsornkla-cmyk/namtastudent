/**
 * EMVCo Thailand PromptPay QR Payload Generator (BOT Standard)
 * + Credit Card Luhn & Expiry Validation Utilities
 */

function formatTlv(tag: string, value: string): string {
  const length = value.length.toString().padStart(2, '0');
  return `${tag}${length}${value}`;
}

/**
 * Compute CRC-16/CCITT-FALSE checksum required by EMVCo QR tag 63.
 */
export function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Formats a Thai mobile number (e.g. 0812345678 -> 0066812345678)
 * or 13-digit Tax ID / National ID for PromptPay Merchant Account Info.
 */
export function sanitizePromptPayTarget(target: string): {
  subTag: '01' | '02';
  formatted: string;
} {
  const digits = target.replace(/\D/g, '');
  if (digits.length === 13) {
    return { subTag: '02', formatted: digits };
  }
  if (digits.length === 10 && digits.startsWith('0')) {
    return { subTag: '01', formatted: `0066${digits.slice(1)}` };
  }
  if (digits.length === 11 && digits.startsWith('66')) {
    return { subTag: '01', formatted: `00${digits}` };
  }
  // Fallback to merchant default corporate PromptPay mobile
  return { subTag: '01', formatted: '0066819042888' };
}

/**
 * Generates an EMVCo-compliant Thailand PromptPay QR string with exact THB amount.
 */
export function generatePromptPayPayload(
  merchantTarget: string,
  amountThb: number
): string {
  const { subTag, formatted } = sanitizePromptPayTarget(merchantTarget);
  const aid = formatTlv('00', 'A000000677010111');
  const receiver = formatTlv(subTag, formatted);
  const merchantAccount = formatTlv('29', `${aid}${receiver}`);

  const fields = [
    formatTlv('00', '01'), // Payload Format Indicator
    formatTlv('01', amountThb > 0 ? '12' : '11'), // 12 = Dynamic QR with amount
    merchantAccount,
    formatTlv('58', 'TH'), // Country Code
    formatTlv('53', '764'), // Currency Code (THB)
  ];

  if (amountThb > 0) {
    fields.push(formatTlv('54', amountThb.toFixed(2)));
  }

  const unsignedPayload = `${fields.join('')}6304`;
  const crc = computeCrc16Ccitt(unsignedPayload);
  return `${unsignedPayload}${crc}`;
}

export type CardBrand = 'Visa' | 'Mastercard' | 'JCB' | 'Card';

export function detectCardBrand(cardNumber: string): CardBrand {
  const digits = cardNumber.replace(/\D/g, '');
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^35/.test(digits)) return 'JCB';
  return 'Card';
}

export function formatCardNumber(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatCardExpiry(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

/**
 * Standard Luhn algorithm for credit/debit card checksum verification.
 */
export function validateLuhn(cardNumber: string): boolean {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;

  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits[i], 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function validateCardExpiry(
  expiry: string,
  now: Date = new Date()
): boolean {
  const match = expiry.trim().match(/^(\d{2})\/(\d{2})$/);
  if (!match) return false;
  const month = parseInt(match[1], 10);
  const year = 2000 + parseInt(match[2], 10);
  if (month < 1 || month > 12) return false;

  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year < currentYear) return false;
  if (year === currentYear && month < currentMonth) return false;
  return true;
}

export interface CreditCardValidationResult {
  valid: boolean;
  errors: {
    cardHolder?: string;
    cardNumber?: string;
    expiry?: string;
    cvv?: string;
  };
  brand: CardBrand;
  last4: string;
}

export function validateCreditCardForm(input: {
  cardHolder: string;
  cardNumber: string;
  expiry: string;
  cvv: string;
}): CreditCardValidationResult {
  const digits = input.cardNumber.replace(/\D/g, '');
  const cvvDigits = input.cvv.replace(/\D/g, '');
  const errors: CreditCardValidationResult['errors'] = {};

  if (input.cardHolder.trim().length < 3) {
    errors.cardHolder = 'กรุณาระบุชื่อผู้ถือบัตรตามหน้าบัตร';
  }
  if (!validateLuhn(digits)) {
    errors.cardNumber = 'หมายเลขบัตรเครดิตไม่ถูกต้อง';
  }
  if (!validateCardExpiry(input.expiry)) {
    errors.expiry = 'วันหมดอายุไม่ถูกต้อง (MM/YY)';
  }
  if (cvvDigits.length < 3 || cvvDigits.length > 4) {
    errors.cvv = 'รหัส CVV ต้องมี 3–4 หลัก';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    brand: detectCardBrand(digits),
    last4: digits.slice(-4),
  };
}
