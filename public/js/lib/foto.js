// Redimensiona una foto en el navegador antes de enviarla: JPEG cuadrado de 200px.
// Así se guarda una imagen pequeña (decenas de KB) y no la foto original del teléfono.

const SIZE = 200;
const MAX_LENGTH = 140_000; // un poco por debajo del límite del servidor (150 000)

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No pudimos abrir esa imagen. Prueba con otra foto.'));
    };
    img.src = url;
  });
}

/**
 * @param {File} file
 * @returns {Promise<string>} data URL «data:image/jpeg;base64,…»
 */
export async function resizePhoto(file) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Elige un archivo de imagen (foto).');
  }
  const img = await loadImage(file);

  // Recorte centrado al cuadrado.
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = (img.naturalWidth - side) / 2;
  const sy = (img.naturalHeight - side) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; // fondo blanco para imágenes con transparencia
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, SIZE, SIZE);

  for (const quality of [0.85, 0.75, 0.6, 0.45]) {
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length <= MAX_LENGTH) return dataUrl;
  }
  throw new Error('La foto sigue siendo muy grande. Prueba con otra.');
}

// ——— Fotos de los deseos ———

const WISH_IMAGE_MAX_LENGTH = 300_000; // por debajo del límite del servidor (320 000)
const WISH_THUMB_SIZE = 112; // se muestra a 56px: el doble para pantallas nítidas
const WISH_THUMB_MAX_LENGTH = 28_000; // por debajo del límite del servidor (30 000)

function toJpeg(canvas, maxLength) {
  for (const quality of [0.82, 0.72, 0.6, 0.48]) {
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length <= maxLength) return dataUrl;
  }
  return null;
}

function draw(img, width, height, crop) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  if (crop) ctx.drawImage(img, crop.sx, crop.sy, crop.side, crop.side, 0, 0, width, height);
  else ctx.drawImage(img, 0, 0, width, height);
  return canvas;
}

/**
 * Prepara la foto de un deseo: una versión grande (lado mayor de hasta 1000px, sin recortar)
 * para verla ampliada, y una miniatura cuadrada para la lista.
 * @param {File} file
 * @returns {Promise<{ image: string, thumb: string }>}
 */
export async function prepareWishImage(file) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Elige un archivo de imagen (foto).');
  }
  const img = await loadImage(file);
  const longest = Math.max(img.naturalWidth, img.naturalHeight);

  let image = null;
  for (const maxSide of [1000, 800, 600]) {
    const scale = Math.min(1, maxSide / longest);
    const canvas = draw(img, Math.round(img.naturalWidth * scale), Math.round(img.naturalHeight * scale));
    image = toJpeg(canvas, WISH_IMAGE_MAX_LENGTH);
    if (image) break;
  }

  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const crop = { sx: (img.naturalWidth - side) / 2, sy: (img.naturalHeight - side) / 2, side };
  const thumb = toJpeg(draw(img, WISH_THUMB_SIZE, WISH_THUMB_SIZE, crop), WISH_THUMB_MAX_LENGTH);

  if (!image || !thumb) throw new Error('La foto sigue siendo muy grande. Prueba con otra.');
  return { image, thumb };
}
