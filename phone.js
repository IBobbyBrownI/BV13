export function belarusPhoneDigits(value) {
  if (typeof value !== 'string') return null;
  const text=value.trim();
  if (!/^\+?[\d\s().-]*$/.test(text)) return null;
  const digits=text.replace(/\D/g,'');
  if (text.startsWith('+')) return digits.startsWith('375') ? digits.slice(3) : null;
  if (digits.startsWith('375') && digits.length >= 12) return digits.slice(3);
  if (digits.startsWith('80') && digits.length === 11) return digits.slice(2);
  return digits;
}

export function normalizeBelarusPhone(value) {
  const digits=belarusPhoneDigits(value);
  return /^[1-9]\d{8}$/.test(digits??'') ? '+375'+digits : '';
}

export function formatBelarusPhone(value) {
  const digits=belarusPhoneDigits(value);
  if (digits===null || digits.length>9) return value;
  if (!digits) return value.trim().startsWith('+375') ? '+375 ' : '';
  const local=digits;
  let formatted='+375 ('+local.slice(0,2);
  if (local.length>2) formatted+=') '+local.slice(2,5);
  if (local.length>5) formatted+='-'+local.slice(5,7);
  if (local.length>7) formatted+='-'+local.slice(7,9);
  return formatted;
}
