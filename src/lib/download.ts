export const downloadText = (name: string, text: string, type: string) => downloadBlob(name, new Blob([text], { type }));
export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function fileName(name: string, ext: string): string {
  const base = name.trim().replace(/[^\p{L}\p{N}._ -]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return `${base || 'scenario'}.${ext}`;
}
