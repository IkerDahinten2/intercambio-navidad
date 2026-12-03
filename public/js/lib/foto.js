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
