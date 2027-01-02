import {
  Bold,
  Italic,
  Heading2,
  List,
  Link2,
  Code,
  Quote,
  Eye,
  Edit3,
} from "lucide-react";

const FORMAT_ACTIONS = [
  { id: "bold", label: "Bold", icon: Bold, prefix: "**", suffix: "**", sample: "bold text" },
  { id: "italic", label: "Italic", icon: Italic, prefix: "*", suffix: "*", sample: "italic text" },
  { id: "heading", label: "Heading", icon: Heading2, prefix: "\n## ", suffix: "\n", sample: "Section heading" },
  { id: "list", label: "List", icon: List, prefix: "\n- ", suffix: "", sample: "List item" },
  { id: "quote", label: "Quote", icon: Quote, prefix: "\n> ", suffix: "", sample: "Quote text" },
  { id: "code", label: "Code", icon: Code, prefix: "`", suffix: "`", sample: "code" },
  { id: "link", label: "Link", icon: Link2, prefix: "[", suffix: "](https://example.com)", sample: "link text" },
];

function MarkdownToolbar({ onInsert, showPreview, onTogglePreview }) {
  return (
    <div className="editor-toolbar">
      <div className="toolbar-buttons" role="toolbar" aria-label="Markdown formatting">
        {FORMAT_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.id}
              type="button"
              className="toolbar-btn"
              title={action.label}
              aria-label={action.label}
              disabled={showPreview}
              onClick={() =>
                onInsert(action.prefix, action.suffix, action.sample)
              }
            >
              <Icon size={16} aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className={`toolbar-btn${showPreview ? " active" : ""}`}
        onClick={onTogglePreview}
      >
        {showPreview ? (
          <>
            <Edit3 size={15} aria-hidden="true" />
            Write
          </>
        ) : (
          <>
            <Eye size={15} aria-hidden="true" />
            Preview
          </>
        )}
      </button>
    </div>
  );
}

export default MarkdownToolbar;
