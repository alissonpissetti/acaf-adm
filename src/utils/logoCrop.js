import {
  isRasterImageFile,
  isSvgFile,
  loadImageFromFile,
} from './avatarCrop.js';

export { isRasterImageFile, isSvgFile, loadImageFromFile };

export const LOGO_MAX_SOURCE_BYTES = 15 * 1024 * 1024;
export const LOGO_MAX_SOURCE_LABEL = '15 MB';
export const LOGO_UPLOAD_MAX_BYTES = 2 * 1024 * 1024;
export const LOGO_OUTPUT_SIZE = 1024;
/** Abaixo de 1 = afasta (cabe banner largo no quadro). */
export const LOGO_MIN_ZOOM = 0.15;
export const LOGO_MAX_ZOOM = 4;

/** Escala “conter”: imagem inteira visível no viewport em zoom 1. */
export function getLogoContainScale(image, viewportSize) {
  return Math.min(viewportSize / image.width, viewportSize / image.height);
}

export function clampLogoOffset(image, viewportSize, scale, offsetX, offsetY) {
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  const maxOffsetX = Math.abs(drawWidth - viewportSize) / 2;
  const maxOffsetY = Math.abs(drawHeight - viewportSize) / 2;

  return {
    offsetX: Math.min(maxOffsetX, Math.max(-maxOffsetX, offsetX)),
    offsetY: Math.min(maxOffsetY, Math.max(-maxOffsetY, offsetY)),
  };
}

export function sampleImageColorAt(image, imageX, imageY) {
  const x = Math.min(image.width - 1, Math.max(0, Math.floor(imageX)));
  const y = Math.min(image.height - 1, Math.max(0, Math.floor(imageY)));
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível ler a cor.');
  ctx.drawImage(image, x, y, 1, 1, 0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  const toHex = (n) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function normalizeBackgroundColor(backgroundColor) {
  if (!backgroundColor || backgroundColor === 'transparent') return null;
  return backgroundColor;
}

export async function cropSquareImageToBlob(
  image,
  {
    viewportSize,
    zoom,
    offsetX,
    offsetY,
    outputSize = LOGO_OUTPUT_SIZE,
    backgroundColor = null,
  },
) {
  const containScale = getLogoContainScale(image, viewportSize);
  const scale = containScale * zoom;
  const ratio = outputSize / viewportSize;
  const scaledOffsetX = offsetX * ratio;
  const scaledOffsetY = offsetY * ratio;
  const scaledScale = scale * ratio;

  const canvas = document.createElement('canvas');
  canvas.width = outputSize;
  canvas.height = outputSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível preparar o recorte.');

  const fill = normalizeBackgroundColor(backgroundColor);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, outputSize, outputSize);
  } else {
    ctx.clearRect(0, 0, outputSize, outputSize);
  }

  const drawWidth = image.width * scaledScale;
  const drawHeight = image.height * scaledScale;
  const x = outputSize / 2 - drawWidth / 2 + scaledOffsetX;
  const y = outputSize / 2 - drawHeight / 2 + scaledOffsetY;

  ctx.drawImage(image, x, y, drawWidth, drawHeight);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Não foi possível gerar a logo recortada.'));
      },
      'image/png',
    );
  });

  return blob;
}

export async function cropLogoImageToFile(image, cropState, fileName = 'logo.png') {
  let outputSize = LOGO_OUTPUT_SIZE;
  let lastBlob = null;

  while (outputSize >= 320) {
    const blob = await cropSquareImageToBlob(image, { ...cropState, outputSize });
    lastBlob = blob;
    if (blob.size <= LOGO_UPLOAD_MAX_BYTES) {
      const base = (fileName || 'logo').replace(/\.[^.]+$/, '');
      return new File([blob], `${base}.png`, { type: 'image/png' });
    }
    outputSize = Math.floor(outputSize * 0.82);
  }

  if (lastBlob && lastBlob.size <= LOGO_UPLOAD_MAX_BYTES * 1.05) {
    const base = (fileName || 'logo').replace(/\.[^.]+$/, '');
    return new File([lastBlob], `${base}.png`, { type: 'image/png' });
  }

  throw new Error('Logo muito grande após o recorte. Reduza o zoom ou use menos resolução.');
}