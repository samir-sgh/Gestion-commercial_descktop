import { convertFileSrc } from '@tauri-apps/api/core';

export function getPrintableAssetSrc(value) {
  if (!value) return '';

  if (/^(https?:|data:|asset:|blob:)/i.test(value) || value.startsWith('/')) {
    return value;
  }

  return convertFileSrc(value);
}
