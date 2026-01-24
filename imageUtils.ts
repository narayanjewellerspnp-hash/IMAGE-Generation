
import JSZip from 'jszip';

export type ImageFormat = 'jpg' | 'png' | 'webp';

const FORMAT_MAP: Record<ImageFormat, 'image/jpeg' | 'image/png' | 'image/webp'> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp'
};

export const convertFormat = (base64Str: string, format: 'image/jpeg' | 'image/png' | 'image/webp'): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject('No context');
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject('Blob creation failed');
      }, format, 0.95);
    };
    img.onerror = reject;
    img.src = base64Str;
  });
};

export const createJobZip = async (images: string[], selectedFormats: ImageFormat[]): Promise<Blob> => {
  const zip = new JSZip();
  
  const angleNames = ['aesthetic_hero_45deg', 'technical_top_0deg', 'technical_profile_90deg', 'technical_iso_45deg'];

  for (let i = 0; i < images.length; i++) {
    const base64 = images[i];
    const baseName = angleNames[i] || `shot_${i}`;
    
    for (const fmtKey of selectedFormats) {
      const mime = FORMAT_MAP[fmtKey];
      try {
        const blob = await convertFormat(base64, mime);
        zip.file(`${baseName}.${fmtKey}`, blob);
      } catch (err) {
        console.error(`Failed to convert ${baseName} to ${fmtKey}`, err);
      }
    }
  }

  return zip.generateAsync({ type: 'blob' });
};

export const downloadSingle = async (base64: string, filename: string, format: ImageFormat) => {
  const mime = FORMAT_MAP[format];
  try {
    const blob = await convertFormat(base64, mime);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error("Single download failed:", err);
  }
};
