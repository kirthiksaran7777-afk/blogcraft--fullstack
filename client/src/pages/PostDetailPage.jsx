import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Edit3, Trash2, Send } from "lucide-react";
import { postsApi } from "../api/posts.api";
import { useAuth } from "../context/AuthContext";
import { formatDate } from "../utils/formatDate";
import MarkdownPreview from "../components/MarkdownPreview";
import StatusBadge from "../components/StatusBadge";
import ConfirmModal from "../components/ConfirmModal";

function PostDetailContent({ id }) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    let active = true;

    postsApi
      .getById(id)
      .then((data) => {
        if (active) setPost(data.post);
      })
      .catch((err) => {
        if (active) {
          setError(
            err.status === 404
              ? "This post does not exist or is not publicly available."
              : err.message || "Failed to load post."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const isAuthor = Boolean(user && post && user.id === post.author?.id);

  async function handlePublish() {
    setPublishing(true);
    setError("");
    try {
      const data = await postsApi.publish(post.id);
      setPost(data.post);
    } catch (err) {
      setError(err.message || "Could not publish post.");
    } finally {
      setPublishing(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await postsApi.remove(post.id);
      navigate("/my-posts");
    } catch (err) {
      setError(err.message || "Could not delete post.");
      setShowDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return <div className="loading-block">Loading post...</div>;
  }

  if (!post) {
    return (
      <div className="empty-state">
        <h3>Post not found</h3>
        <p>{error || "We couldn't find the post you're looking for."}</p>
        <Link to="/" className="btn btn-primary">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Home
        </Link>
      </div>
    );
  }

  return (
    <article className="post-detail">
      <div className="post-detail-top">
        <Link to="/" className="btn btn-secondary btn-sm">
          <ArrowLeft size={15} aria-hidden="true" />
          Back to Home
        </Link>

        {isAuthor && (
          <div className="post-actions">
            {post.status === "draft" && (
              <button
                type="button"
                className="btn btn-success btn-sm"
                onClick={handlePublish}
                disabled={publishing}
              >
                <Send size={14} aria-hidden="true" />
                {publishing ? "Publishing..." : "Publish"}
              </button>
            )}
            <Link
              to={`/posts/${post.id}/edit`}
              className="btn btn-secondary btn-sm"
            >
              <Edit3 size={14} aria-hidden="true" />
              Edit
            </Link>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => setShowDelete(true)}
            >
              <Trash2 size={14} aria-hidden="true" />
              Delete
            </button>
          </div>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <h1 className="post-detail-title">{post.title}</h1>

      <div className="post-detail-meta">
        <span>By <strong>{post.author?.name}</strong></span>
        <span aria-hidden="true">·</span>
        <span>
          {post.status === "published"
            ? `Published ${formatDate(post.publishedAt || post.createdAt)}`
            : `Updated ${formatDate(post.updatedAt)}`}
        </span>
        {post.status === "draft" && <StatusBadge status="draft" />}
      </div>

      {post.tags?.length > 0 && (
        <div className="post-card-tags" style={{ marginBottom: "1.25rem" }}>
          {post.tags.map((tag) => (
            <Link
              key={tag.id}
              to={`/?tag=${encodeURIComponent(tag.name)}`}
              className="tag-pill"
            >
              #{tag.name}
            </Link>
          ))}
        </div>
      )}

      {post.imageUrl && !imageFailed && (
        <img
          src={post.imageUrl}
          alt={post.title}
          className="post-detail-image"
          onError={() => setImageFailed(true)}
        />
      )}

      <MarkdownPreview content={post.content} />

      {showDelete && (
        <ConfirmModal
          title="Delete this post?"
          message={`"${post.title}" will be permanently removed. This action cannot be undone.`}
          busy={deleting}
          onConfirm={handleDelete}
          onCancel={() => setShowDelete(false)}
        />
      )}
    </article>
  );
}

function PostDetailPage() {
  const { id } = useParams();
  return <PostDetailContent key={id} id={id} />;
}

export default PostDetailPage;
