import type { AnalysisSession } from '../types';

export const MAX_UPLOAD_MB = 50; // the default of MAX_UPLOAD_SIZE_MB in the backend

/** Checks that need no server. The server checks everything again. */
export function fileError(file: File): string | undefined {
  if (!/\.(csv|xlsx)$/i.test(file.name)) return 'This file type is not supported. Choose a .csv or .xlsx file.';
  if (file.size === 0) return 'This file is empty.';
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `This file is larger than ${MAX_UPLOAD_MB} MB.`;
}

function download(name: string, url: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
}

export function downloadChart(base64: string, number: number) {
  download(`chart-${number}.png`, `data:image/png;base64,${base64}`);
}

export function exportFileName(chat: AnalysisSession): string {
  return `${chat.title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'chat'}-report`;
}

export function exportMarkdown(chat: AnalysisSession, datasetName?: string) {
  const parts = [`# ${chat.title}`, `Dataset: ${datasetName ?? 'unknown'}  \nExported on: ${new Date().toLocaleString()}`];
  for (const message of chat.messages) {
    if (!message.content) continue;
    if (message.role === 'user') parts.push(`---\n\n## Question\n\n${message.content}`);
    else if (message.role === 'error') parts.push(`## Error\n\n${message.content}`);
    else {
      parts.push(`## Answer\n\n${message.content}`);
      if (message.generated_code) parts.push(`### Python code\n\n\`\`\`python\n${message.generated_code}\n\`\`\``);
    }
  }
  const url = URL.createObjectURL(new Blob([parts.join('\n\n') + '\n'], { type: 'text/markdown' }));
  download(`${exportFileName(chat)}.md`, url);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
