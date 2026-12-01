// No 0/O or 1/I so codes are easy to read out loud.
// 32 symbols x 5 places = about 33 million codes, drawn from the browser's secure random source.
// (256 is a multiple of 32, so masking one random byte gives every symbol the same chance.)
export const CODE_LEN = 5;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const genCode = () => {
  const bytes = new Uint8Array(CODE_LEN);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b & 31]).join('');
};
export const cleanCode = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN);
