const EMAIL_PATTERN = /\S+@\S+\.\S+/
const URL_PATTERN = /^https?:\/\/\S+/i
const IP_PATTERN = /^\d{1,3}(?:\.\d{1,3}){3}$/
const PHONE_PATTERN = /^\+?[0-9][0-9 ().-]{5,}$/
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(?:[T ].*)?$/
const DIGIT_RUN_PATTERN = /^[0-9 ().-]+$/
const STREET_PATTERN = /^\d{1,6}\s+\S+.*\b(street|st\.?|avenue|ave\.?|road|rd\.?|lane|ln\.?|drive|dr\.?|boulevard|blvd\.?|way|court|ct\.?|suite|ste\.?|apartment|apt\.?|floor)\b/i
const OPAQUE_PATTERN = /[A-Za-z0-9_+/=-]{20,}/
const SECRET_NAME_PATTERN = /(password|passwd|secret|credential|birth|address|street|postal|ssn|iban|routing|payment|paypal|cardnumber|card_number)/i
const IDENTIFIER_NAME_PATTERN = /(username|identifier|userid|user_id|uid|token|hash|session)/i
const PHONE_NAME_PATTERN = /(phone|mobile|telephone|cell)/i

function digitCount(value: string): number {
  return (value.match(/\d/g) ?? []).length
}

function isOpaqueToken(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const text = value.trim()
  return OPAQUE_PATTERN.test(text) && /\d/.test(text) && /[A-Za-z]/.test(text)
}

function isPhoneLike(path: string, value: unknown): boolean {
  if (!PHONE_NAME_PATTERN.test(path)) return false
  if (typeof value === 'number') {
    const digits = String(Math.abs(value)).replace(/\D/g, '')
    return digits.length >= 7 && digits.length <= 15
  }
  if (typeof value !== 'string') return false
  const text = value.trim()
  const digits = digitCount(text)
  return DIGIT_RUN_PATTERN.test(text) && digits >= 7 && digits <= 15
}

export function looksSensitiveValue(value: unknown): boolean {
  if (typeof value === 'number') return Number.isInteger(value) && Math.abs(value) >= 1e13
  if (Array.isArray(value)) return value.some(looksSensitiveValue)
  if (typeof value !== 'string') return false

  const text = value.trim()
  if (!text) return false
  if (EMAIL_PATTERN.test(text)) return true
  if (URL_PATTERN.test(text)) return true
  if (IP_PATTERN.test(text)) return true
  if (ISO_DATE_PATTERN.test(text)) return false

  const digits = digitCount(text)
  if (PHONE_PATTERN.test(text) && digits >= 7 && digits <= 15) return true
  if (DIGIT_RUN_PATTERN.test(text) && digits >= 13) return true
  return STREET_PATTERN.test(text)
}

export function isSensitiveField(path: string, value?: unknown): boolean {
  if (looksSensitiveValue(value)) return true
  if (SECRET_NAME_PATTERN.test(path)) return true
  if (IDENTIFIER_NAME_PATTERN.test(path) && isOpaqueToken(value)) return true
  return isPhoneLike(path, value)
}
