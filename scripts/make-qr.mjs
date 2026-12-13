// Generuje kod QR do strony: qr/qr.png i qr/qr.svg
import QRCode from 'qrcode';
const url = process.argv[2] ?? 'https://kacperous.github.io/Swizz/';
const opts = { errorCorrectionLevel: 'H', margin: 2, color: { dark: '#0b1026', light: '#ffffff' } };
await QRCode.toFile(new URL('../qr/qr.png', import.meta.url).pathname, url, { ...opts, width: 1200 });
await QRCode.toFile(new URL('../qr/qr.svg', import.meta.url).pathname, url, { ...opts, type: 'svg' });
console.log('QR ->', url);
