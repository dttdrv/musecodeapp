import { memo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "../api";

// Assistant-message rendering: GFM markdown (bold, lists, tables, code).
// Styles live in theme/markdown.css under the .md scope.
export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="md text-[16px] leading-[27px]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Route links through the OS browser; never navigate the app window.
          a: ({ href, children }) => (
            <a
              href={href}
              onClick={(e) => {
                e.preventDefault();
                if (href) void api.openExternal(href);
              }}>
              {children}
            </a>
          ),
        }}>
        {text}
      </ReactMarkdown>
    </div>
  );
});
