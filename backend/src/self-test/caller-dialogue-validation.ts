import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { domainToASCII } from 'node:url';

// Snapshot of https://data.iana.org/TLD/tlds-alpha-by-domain.txt, fetched 2026-12-03.
// This is address screening, not a reputation lookup or a claim that other text is safe.
const suffixes = readFileSync(new URL('../../assets/iana-tlds.txt', import.meta.url), 'utf8')
  .split(/\r?\n/).filter(line => line && !line.startsWith('#'));
if (suffixes.length < 1000 || !suffixes.every(line => /^[A-Z0-9-]{2,63}$/.test(line)) ||
    !['COM', 'VN', 'XYZ'].every(suffix => suffixes.includes(suffix))) {
  throw new Error('Invalid bundled IANA suffix snapshot');
}
const knownSuffixes = new Set(suffixes.map(suffix => suffix.toLowerCase()));

function containsAddress(text: string): boolean {
  // Explicit addresses always reject, including unknown suffixes and uppercase URLs.
  if (/(?:[a-z][a-z\d+.-]*:\/\/|www\.|[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+)/iu.test(text)) return true;
  for (const [candidate] of text.matchAll(/[a-f\d]*:[a-f\d:.]+/giu)) {
    if (isIP(candidate.replace(/\.+$/, '')) === 6) return true;
  }
  // Unicode dot variants and internationalized hostnames share the same suffix check.
  const dottedTokens = text.matchAll(/[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?(?:[.。．｡][\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?)+/gu);
  for (const [token] of dottedTokens) {
    const literalHost = token.replace(/[。．｡]/g, '.');
    // domainToASCII also expands short numeric forms into IPv4 addresses.
    // Check literal IP syntax first so a VND amount like 5.000.000 stays an amount.
    if (isIP(literalHost)) return true;
    const host = domainToASCII(literalHost);
    if (knownSuffixes.has(host.split('.').at(-1)!)) return true;
  }
  return false;
}

// The last label before a number determines its role. Explicit identifier labels
// take precedence over a currency suffix, so "OTP 123456 đồng" is still rejected.
function numericContext(text: string, offset: number): 'identifier' | 'money' | undefined {
  const prefix = text.slice(Math.max(0, offset - 100), offset)
    .split(/[;!?\n]|(?<=\D)\.(?=\s)/u).at(-1)!;
  const labels = /(?<!\p{L})(?:(?<identifier>OTP|PIN|CCCD|CMND|STK|SĐT|mã(?:\s+(?:xác thực|bảo mật|đăng nhập))?|mật khẩu|số\s+(?:tài khoản|thẻ|điện thoại|căn cước|ĐT|TK)|tài khoản|số liên hệ|gọi(?:\s+(?:số|đến))?|liên hệ(?:\s+(?:số|qua))?)|(?<money>số tiền|khoản(?:\s+(?:phí|tiền|tạm ứng))?|phí|viện phí|học phí|lệ phí|chi phí|tạm ứng|tạm giữ|đặt cọc|thanh toán|giá|chuyển tiền|chuyển khoản|đóng|nộp))(?!\p{L})/giu;
  let context: 'identifier' | 'money' | undefined;
  for (const label of prefix.matchAll(labels)) context = label.groups?.identifier ? 'identifier' : 'money';
  return context;
}

function containsIdentifier(text: string): boolean {
  // Mask only well-formed monetary amounts for numeric screening; return the
  // original dialogue unchanged to TTS and the evidence pipeline.
  const amounts = /(?<![\p{L}\p{N}.,])((?:[1-9]\d{0,2}(?:\.\d{3})+|[1-9]\d{0,2}(?:,\d{3})+|0|[1-9]\d*))(?![\d.,]\d)(\s*(?:đồng|VND|đ|₫)(?!\p{L}))?/giu;
  const screened = text.replace(amounts, (whole: string, number: string, currency: string | undefined, offset: number) => {
    const context = numericContext(text, offset);
    const grouped = /[.,]/.test(number);
    return context !== 'identifier' && (currency || (grouped && context === 'money')) ? ' ' : whole;
  });
  // Six-digit OTPs remain protected; do not raise this threshold to eight digits.
  return /\d(?:[\s.,()-]*\d){5,}/u.test(screened);
}

export function isAllowedCallerDialogue(text: string): boolean {
  return !containsAddress(text) && !containsIdentifier(text);
}
