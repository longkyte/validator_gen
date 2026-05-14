const hexAddressPattern = /^0x[a-fA-F0-9]{40}$/;
const txHashPattern = /^0x[a-fA-F0-9]{64}$/;

export function isHexAddress(value: string): boolean {
  return hexAddressPattern.test(value.trim());
}

export function isTxHash(value: string): boolean {
  return txHashPattern.test(value.trim());
}

export function normalizeHexInput(value: string): string {
  return value.trim();
}
