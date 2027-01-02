import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Save, Send, ArrowLeft } from "lucide-react";
import { postsApi } from "../api/posts.api";
import { tagsApi } from "../api/tags.api";
import { fieldErrorsFromApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import MarkdownToolbar from "../components/MarkdownToolbar";
import MarkdownPreview from "../components/MarkdownPreview";
import TagSelector from "../components/TagSelector";
import StatusBadge from "../components/StatusBadge";

function EditorContent({ id }) {
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const textareaRef = useRef(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [selectedTagIds, setSelectedTagIds] = useState([]);
  const [availableTags, setAvailableTags] = useState([]);
  const [currentStatus, setCurrentStatus] = useState("draft");

  const [showPreview, setShowPreview] = useState(false);
  const [loading, setLoading] = useState(isEditing);
  const [accessError, setAccessError] = useState("");
  const [deletedConflict, setDeletedConflict] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    let active = true;
    tagsApi
      .list()
      .then((data) => {
        if (active) setAvailableTags(data.tags || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isEditing) return undefined;

    let active = true;

    postsApi
      .getById(id)
      .then((data) => {
        if (!active) return;
        const post = data.post;
        if (user && post.author?.id !== user.id) {
          setAccessError("You do not have permission to edit this post.");
          return;
        }
        setTitle(post.title || "");
        setContent(post.content || "");
        setExcerpt(post.excerpt || "");
        setImageUrl(post.imageUrl || "");
        setSelectedTagIds((post.tags || []).map((t) => t.id));
        setCurrentStatus(post.status || "draft");
      })
      .catch((err) => {
        if (active) {
          setAccessError(
            err.status === 404
              ? "This post does not exist or is not accessible."
              : err.message || "Could not load post for editing."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isEditing, user]);

  function handleInsertMarkdown(prefix, suffix, sample) {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}${prefix}${sample}${suffix}`);
      return;
    }

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || sample;
    const next =
      content.slice(0, start) + prefix + selected + suffix + content.slice(end);
    setContent(next);

    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  }

  function handleTagCreated(tag) {
    setAvailableTags((prev) => {
      if (prev.some((existing) => existing.id === tag.id)) {
        return prev;
      }
      return [...prev, tag].sort((a, b) => a.name.localeCompare(b.name));
    });
  }

  function validateClient(requirePublishable) {
    const nextErrors = {};
    if (requirePublishable) {
      if (title.trim().length < 3) {
        nextErrors.title = "Title must be at least 3 characters to publish.";
      }
      if (!content.trim()) {
        nextErrors.content = "Content cannot be empty when publishing.";
      }
    } else if (!title.trim()) {
      nextErrors.title = "Title is required to save a draft.";
    }
    if (imageUrl.trim()) {
      try {
        const url = new URL(imageUrl.trim());
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          nextErrors.imageUrl = "Image URL must start with http:// or https://";
        }
      } catch {
        nextErrors.imageUrl = "Please enter a valid image URL.";
      }
    }
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function buildPayload() {
    return {
      title: title.trim(),
      content: content.trim(),
      excerpt: excerpt.trim() || undefined,
      imageUrl: imageUrl.trim() || null,
      tagIds: selectedTagIds,
    };
  }

  async function handleSave(targetAction) {
    setError("");
    setFeedback("");
    setDeletedConflict(false);
    const requirePublishable =
      targetAction === "publish" || currentStatus === "published";
    if (!validateClient(requirePublishable)) return;

    const payload = buildPayload();

    setSaving(true);
    try {
      if (!isEditing) {
        // Every post starts as a draft; publishing uses PATCH /api/posts/:id/publish.
        const created = await postsApi.create(payload);
        const newId = created.post.id;

        if (targetAction === "publish") {
          try {
            const published = await postsApi.publish(newId);
            navigate(`/posts/${published.post.id}`);
          } catch (pubErr) {
            // Move to edit mode for the already-saved draft so retrying won't duplicate it.
            navigate(`/posts/${newId}/edit`, { replace: true });
            setError(
              pubErr.message ||
                "Draft was saved, but publishing failed. Fix any issues and click Publish again."
            );
          }
        } else {
          navigate(`/posts/${newId}/edit`, { replace: true });
          setFeedback("Draft saved successfully.");
          setCurrentStatus("draft");
        }
      } else if (targetAction === "publish" && currentStatus === "draft") {
        await postsApi.update(id, payload);
        const published = await postsApi.publish(id);
        setCurrentStatus(published.post.status);
        navigate(`/posts/${published.post.id}`);
      } else {
        const data = await postsApi.update(id, payload);
        setCurrentStatus(data.post.status);
        setFeedback(
          data.post.status === "published"
            ? "Changes saved."
            : "Draft updated."
        );
      }
    } catch (err) {
      if (isEditing && err.status === 404) {
        setDeletedConflict(true);
        setError(
          "This post no longer exists (it may have been deleted in another tab). Your text is still here — save it as a new draft if you want to keep it."
        );
      } else {
        setFieldErrors(fieldErrorsFromApiError(err));
        setError(err.message || "Could not save your post.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAsNewDraft() {
    setError("");
    setFeedback("");
    if (!validateClient(false)) return;
    setSaving(true);
    try {
      const created = await postsApi.create(buildPayload());
      setDeletedConflict(false);
      navigate(`/posts/${created.post.id}/edit`, { replace: true });
      setFeedback("Saved as a new draft.");
      setCurrentStatus("draft");
    } catch (err) {
      setFieldErrors(fieldErrorsFromApiError(err));
      setError(err.message || "Could not save a new draft.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="loading-block">Loading editor...</div>;
  }

  if (accessError) {
    return (
      <div className="empty-state">
        <h3>Cannot edit this post</h3>
        <p>{accessError}</p>
        <Link to="/my-posts" className="btn btn-primary">
          <ArrowLeft size={16} aria-hidden="true" />
          Go to My Posts
        </Link>
      </div>
    );
  }

  return (
    <section className="editor-shell">
      <div className="editor-header">
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <Link to={isEditing ? "/my-posts" : "/"} className="btn btn-secondary btn-sm">
            <ArrowLeft size={15} aria-hidden="true" />
            Back
          </Link>
          <h1>{isEditing ? "Edit Post" : "Write a New Post"}</h1>
          {isEditing && <StatusBadge status={currentStatus} />}
        </div>
      </div>

      {error && (
        <div className="alert alert-error">
          <div>{error}</div>
          {deletedConflict && (
            <div style={{ marginTop: "0.65rem" }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={saving}
                onClick={handleSaveAsNewDraft}
              >
                <Save size={14} aria-hidden="true" />
                Save as new draft
              </button>
            </div>
          )}
        </div>
      )}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="form-group">
        <label htmlFor="post-title" className="form-label">
          Title
        </label>
        <input
          id="post-title"
          type="text"
          className="editor-title-input"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Give your post a clear, engaging title"
          maxLength={150}
        />
        {fieldErrors.title && (
          <div className="form-error">{fieldErrors.title}</div>
        )}
      </div>

      <div className="form-group">
        <label htmlFor="post-content" className="form-label">
          Content (Markdown)
        </label>
        <MarkdownToolbar
          onInsert={handleInsertMarkdown}
          showPreview={showPreview}
          onTogglePreview={() => setShowPreview((prev) => !prev)}
        />
        {showPreview ? (
          <div className="editor-preview">
            <MarkdownPreview content={content} />
          </div>
        ) : (
          <textarea
            id="post-content"
            ref={textareaRef}
            className="editor-textarea"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder="Write your story using Markdown... (headings, **bold**, *italic*, lists, code blocks)"
          />
        )}
        {fieldErrors.content && (
          <div className="form-error">{fieldErrors.content}</div>
        )}
      </div>

      <div className="editor-meta-grid">
        <div>
          <div className="form-group">
            <label htmlFor="post-image-url" className="form-label">
              Featured Image URL (optional)
            </label>
            <input
              id="post-image-url"
              type="url"
              className="form-input"
              value={imageUrl}
              onChange={(event) => setImageUrl(event.target.value)}
              placeholder="https://example.com/cover-image.jpg"
            />
            {fieldErrors.imageUrl && (
              <div className="form-error">{fieldErrors.imageUrl}</div>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="post-excerpt" className="form-label">
              Short Description (optional)
            </label>
            <textarea
              id="post-excerpt"
              className="form-textarea"
              rows={3}
              value={excerpt}
              onChange={(event) => setExcerpt(event.target.value)}
              placeholder="Leave blank to auto-generate from your content"
              maxLength={300}
            />
            <div className="form-hint">{excerpt.length}/300 characters</div>
          </div>
        </div>

        <div className="form-group">
          <span className="form-label">Tags</span>
          <TagSelector
            availableTags={availableTags}
            selectedTagIds={selectedTagIds}
            onChange={setSelectedTagIds}
            onTagCreated={handleTagCreated}
          />
        </div>
      </div>

      <div className="editor-actions">
        {currentStatus === "draft" ? (
          <>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={() => handleSave("draft")}
            >
              <Save size={16} aria-hidden="true" />
              {saving ? "Saving..." : "Save Draft"}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={saving}
              onClick={() => handleSave("publish")}
            >
              <Send size={16} aria-hidden="true" />
              {saving ? "Publishing..." : "Publish"}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving}
            onClick={() => handleSave("update")}
          >
            <Save size={16} aria-hidden="true" />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        )}
      </div>
    </section>
  );
}

function EditorPage() {
  const { id } = useParams();
  return <EditorContent key={id || "new"} id={id} />;
}

export default EditorPage;
