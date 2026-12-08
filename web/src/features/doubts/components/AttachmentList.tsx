import React from 'react';
import { Download, ExternalLink, FileText, Image as ImageIcon } from 'lucide-react';
import type { DoubtAttachmentItem } from '../types';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getDisplayName(filePath: string): string {
  const parts = filePath.split('/');
  return parts[parts.length - 1] || 'attachment';
}

interface AttachmentListProps {
  attachments: DoubtAttachmentItem[];
}

export const AttachmentList: React.FC<AttachmentListProps> = ({ attachments }) => {
  if (attachments.length === 0) return null;

  const images = attachments.filter((a) => a.mime.startsWith('image/'));
  const pdfs = attachments.filter((a) => a.mime === 'application/pdf');

  return (
    <div className="mt-4 space-y-3">
      {images.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {images.map((att) => (
            <div
              key={att.id}
              className="group overflow-hidden rounded-xl border border-cream-300/80 bg-cream-100/70 dark:border-navy-700 dark:bg-navy-850/70"
            >
              {att.signedUrl ? (
                <a
                  href={att.signedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block relative aspect-video overflow-hidden bg-navy-950/5 dark:bg-navy-950/50"
                >
                  <img
                    src={att.signedUrl}
                    alt={getDisplayName(att.file_path)}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                  />
                  <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-lg bg-navy-900/75 px-2 py-1 text-[11px] font-semibold text-cream-100 backdrop-blur-sm">
                    <ExternalLink className="h-3 w-3" />
                    Open
                  </span>
                </a>
              ) : (
                <div className="flex aspect-video items-center justify-center text-xs text-navy-500 dark:text-cream-400">
                  <ImageIcon className="h-4 w-4 mr-1.5" />
                  Preview unavailable
                </div>
              )}
              <div className="flex items-center justify-between px-3 py-1.5 text-[11px] text-navy-600/80 dark:text-cream-300/70">
                <span className="truncate font-medium">{att.mime.replace('image/', '').toUpperCase()}</span>
                <span>{formatBytes(att.size_bytes)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {pdfs.length > 0 && (
        <div className="space-y-2">
          {pdfs.map((att) => (
            <div
              key={att.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cream-300/80 bg-cream-100/70 px-3.5 py-2.5 dark:border-navy-700 dark:bg-navy-850/70"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-coral-500/15 text-coral-600 dark:text-coral-400">
                  <FileText className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-navy-900 dark:text-cream-100">
                    {getDisplayName(att.file_path)}
                  </p>
                  <p className="text-[11px] text-navy-600/70 dark:text-cream-300/60">
                    PDF &middot; {formatBytes(att.size_bytes)}
                  </p>
                </div>
              </div>

              {att.signedUrl ? (
                <div className="flex items-center gap-2">
                  <a
                    href={att.signedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-cream-300 bg-cream-50 px-2.5 py-1.5 text-xs font-semibold text-navy-800 hover:border-coral-400 dark:border-navy-700 dark:bg-navy-900 dark:text-cream-200 transition"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    View
                  </a>
                  <a
                    href={att.signedUrl}
                    download={getDisplayName(att.file_path)}
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-navy-900 px-2.5 py-1.5 text-xs font-semibold text-cream-100 hover:bg-navy-800 dark:bg-coral-500 dark:text-navy-950 dark:hover:bg-coral-400 transition"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                </div>
              ) : (
                <span className="text-xs text-navy-500 dark:text-cream-400">
                  Link unavailable
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
