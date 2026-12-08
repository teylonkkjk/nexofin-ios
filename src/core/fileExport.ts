import { Capacitor } from '@capacitor/core';

declare global {
  interface Window {
    NexoFinAndroid?: {
      shareTextFile: (fileName: string, mimeType: string, content: string) => void;
    };
    __nexofinHandleBack?: () => boolean;
  }
}

export async function exportTextFile(
  fileName: string,
  content: string,
  mimeType: string,
): Promise<'native' | 'share' | 'download'> {
  if (typeof window !== 'undefined' && window.NexoFinAndroid?.shareTextFile) {
    window.NexoFinAndroid.shareTextFile(fileName, mimeType, content);
    return 'native';
  }

  const blob = new Blob([content], { type: mimeType });

  if (
    Capacitor.isNativePlatform() &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof File !== 'undefined'
  ) {
    try {
      const file = new File([blob], fileName, { type: mimeType });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: fileName });
        return 'share';
      }
    } catch {
      // Usuário cancelou ou navegador não suportou share de arquivo; segue fallback
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'download';
}
