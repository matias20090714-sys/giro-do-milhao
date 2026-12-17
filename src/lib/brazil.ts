export function stripDigits(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * Validates a Brazilian CPF using official mod-11 check digits.
 */
export function validateCPF(rawCpf: string): boolean {
  const cpf = stripDigits(rawCpf);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(cpf[i]) * (10 - i);
  }
  let remainder = (sum * 10) % 11;
  if (remainder === 10) remainder = 0;
  if (remainder !== Number(cpf[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += Number(cpf[i]) * (11 - i);
  }
  remainder = (sum * 10) % 11;
  if (remainder === 10) remainder = 0;
  return remainder === Number(cpf[10]);
}

export function formatCPF(rawCpf: string): string {
  const cpf = stripDigits(rawCpf).slice(0, 11);
  if (cpf.length <= 3) return cpf;
  if (cpf.length <= 6) return `${cpf.slice(0, 3)}.${cpf.slice(3)}`;
  if (cpf.length <= 9) return `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6)}`;
  return `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9, 11)}`;
}

export function maskCPF(rawCpf: string): string {
  const cpf = stripDigits(rawCpf);
  if (cpf.length !== 11) return "***.***.***-**";
  return `***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`;
}

export function formatBRL(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

export function isAdult18Plus(birthDateISO: string): boolean {
  const parsed = new Date(`${birthDateISO}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  const now = new Date();
  let age = now.getUTCFullYear() - parsed.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - parsed.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < parsed.getUTCDate())) {
    age--;
  }
  return age >= 18;
}

/**
 * Generates a realistic EMVCo-formatted PIX BR Code string for demo QR generation.
 */
export function buildDemoPixEmvPayload(txid: string, amountCents: number, merchantName = "GIRO DO MILHAO"): string {
  const amountStr = (amountCents / 100).toFixed(2);
  const f = (id: string, val: string) => `${id}${String(val.length).padStart(2, "0")}${val}`;
  const merchantAccount = f("00", "br.gov.bcb.pix") + f("01", "demo-pix@girodomilhao.example") + f("02", "Deposito Giro do Milhao");
  const additionalData = f("05", txid.slice(0, 25));

  const body =
    f("00", "01") +
    f("01", "12") +
    f("26", merchantAccount) +
    f("52", "0000") +
    f("53", "986") +
    f("54", amountStr) +
    f("58", "BR") +
    f("59", merchantName.slice(0, 25)) +
    f("60", "SAO PAULO") +
    f("62", additionalData) +
    "6304";

  // CRC16-CCITT (0x1021)
  let crc = 0xffff;
  for (let i = 0; i < body.length; i++) {
    crc ^= body.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return body + crc.toString(16).toUpperCase().padStart(4, "0");
}
