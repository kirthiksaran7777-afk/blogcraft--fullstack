import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";

function MarkdownPreview({ content }) {
  if (!content || !content.trim()) {
    return (
      <p style={{ color: "var(--text-muted)", fontStyle: "italic" }}>
        Nothing to preview yet. Start writing in Markdown.
      </p>
    );
  }

  return (
    <div className="markdown-body">
      <ReactMarkdown rehypePlugins={[rehypeSanitize]}>{content}</ReactMarkdown>
    </div>
  );
}

export default MarkdownPreview;
