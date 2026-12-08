import React, { useState } from 'react';
import Markdown, { type Components } from 'react-markdown';
import { Check, Copy } from 'lucide-react';

function isSafeHttpUrl(url: string | undefined): url is string {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

function extractPlainText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractPlainText).join('');
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractPlainText(node.props.children);
  }
  return '';
}

function extractLanguage(node: React.ReactNode): string {
  if (React.isValidElement<{ className?: string }>(node)) {
    const match = /language-([a-z0-9_+-]+)/i.exec(node.props.className ?? '');
    if (match?.[1]) return match[1].toLowerCase();
  }
  return 'code';
}

const CodeBlockWithCopy: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const [copied, setCopied] = useState(false);
  const rawCode = extractPlainText(children).replace(/\n$/, '');
  const language = extractLanguage(children);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-navy-700/40 bg-navy-950 text-cream-100 dark:border-navy-700">
      <div className="flex items-center justify-between border-b border-navy-800 bg-navy-900 px-3 py-1.5 text-[11px] font-semibold text-cream-300/80">
        <span className="uppercase tracking-wider">{language}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-cream-200 hover:bg-navy-800 transition"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-xs sm:text-[13px] leading-relaxed font-mono">
        {children}
      </pre>
    </div>
  );
};

const SAFE_MARKDOWN_COMPONENTS: Components = {
  pre: ({ children }) => <CodeBlockWithCopy>{children}</CodeBlockWithCopy>,
  code: ({ className, children, ...props }) => {
    const isBlock = Boolean(className && className.includes('language-'));
    if (isBlock) {
      return (
        <code className={className} {...props}>
          {children}
        </code>
      );
    }
    return (
      <code
        className="rounded-md bg-navy-900/10 px-1.5 py-0.5 font-mono text-[0.88em] text-navy-900 dark:bg-cream-100/10 dark:text-cream-100"
        {...props}
      >
        {children}
      </code>
    );
  },
  a: ({ href, children }) => {
    if (!isSafeHttpUrl(href)) {
      return <span>{children}</span>;
    }
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold text-coral-600 underline decoration-coral-400/60 underline-offset-2 hover:text-coral-700 dark:text-coral-400 dark:hover:text-coral-300 break-all"
      >
        {children}
      </a>
    );
  },
  p: ({ children }) => <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="mb-2 list-disc pl-5 space-y-1 last:mb-0">{children}</ul>,
  ol: ({ children }) => (
    <ol className="mb-2 list-decimal pl-5 space-y-1 last:mb-0">{children}</ol>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-2 border-coral-400 pl-3 italic text-navy-700/85 dark:text-cream-300/80">
      {children}
    </blockquote>
  ),
  h1: ({ children }) => (
    <h3 className="mt-3 mb-1.5 font-serif text-base font-bold text-navy-900 dark:text-cream-100">
      {children}
    </h3>
  ),
  h2: ({ children }) => (
    <h4 className="mt-2.5 mb-1 font-serif text-sm font-bold text-navy-900 dark:text-cream-100">
      {children}
    </h4>
  ),
  h3: ({ children }) => (
    <h5 className="mt-2 mb-1 text-sm font-bold text-navy-900 dark:text-cream-100">
      {children}
    </h5>
  ),
};

interface SafeMarkdownProps {
  content: string;
  className?: string;
}

/**
 * Renders untrusted doubt/answer markdown strictly via react-markdown without
 * rehype-raw or dangerouslySetInnerHTML. Images are disallowed and raw HTML is escaped.
 */
export const SafeMarkdown: React.FC<SafeMarkdownProps> = ({ content, className = '' }) => {
  return (
    <div className={`text-sm leading-relaxed break-words ${className}`}>
      <Markdown
        components={SAFE_MARKDOWN_COMPONENTS}
        disallowedElements={['img']}
        unwrapDisallowed
        urlTransform={(url) => (isSafeHttpUrl(url) ? url : '')}
      >
        {content}
      </Markdown>
    </div>
  );
};
