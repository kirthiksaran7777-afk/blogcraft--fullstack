import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Eye, Edit3, Trash2, Send } from "lucide-react";
import { postsApi } from "../api/posts.api";
import { formatDate } from "../utils/formatDate";
import StatusBadge from "../components/StatusBadge";
import ConfirmModal from "../components/ConfirmModal";

function MyPostsPage() {
  const [filter, setFilter] = useState("all");
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let active = true;

    postsApi
      .listMine()
      .then((data) => {
        if (active) setPosts(data.posts || []);
      })
      .catch((err) => {
        if (active) setError(err.message || "Could not load your posts.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const counts = {
    all: posts.length,
    published: posts.filter((p) => p.status === "published").length,
    draft: posts.filter((p) => p.status === "draft").length,
  };

  const visiblePosts =
    filter === "all" ? posts : posts.filter((p) => p.status === filter);

  async function handlePublish(postId) {
    setBusyId(postId);
    setError("");
    setFeedback("");
    try {
      const data = await postsApi.publish(postId);
      setPosts((prev) =>
        prev.map((post) => (post.id === postId ? data.post : post))
      );
      setFeedback(`"${data.post.title}" is now published.`);
    } catch (err) {
      setError(err.message || "Failed to publish post.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    const removedTitle = deleteTarget.title;
    setBusyId(deleteTarget.id);
    setError("");
    setFeedback("");
    try {
      await postsApi.remove(deleteTarget.id);
      setPosts((prev) => prev.filter((post) => post.id !== deleteTarget.id));
      setDeleteTarget(null);
      setFeedback(`"${removedTitle}" was deleted.`);
    } catch (err) {
      setError(err.message || "Failed to delete post.");
      setDeleteTarget(null);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>My Posts</h1>
          <p className="post-card-meta">
            Manage your published stories and private drafts.
          </p>
        </div>
        <Link to="/write" className="btn btn-primary">
          <Plus size={16} aria-hidden="true" />
          New Post
        </Link>
      </div>

      <div className="filter-tabs" role="tablist" aria-label="Filter posts by status">
        <button
          type="button"
          role="tab"
          aria-selected={filter === "all"}
          className={`filter-tab${filter === "all" ? " active" : ""}`}
          onClick={() => setFilter("all")}
        >
          All ({counts.all})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === "published"}
          className={`filter-tab${filter === "published" ? " active" : ""}`}
          onClick={() => setFilter("published")}
        >
          Published ({counts.published})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === "draft"}
          className={`filter-tab${filter === "draft" ? " active" : ""}`}
          onClick={() => setFilter("draft")}
        >
          Drafts ({counts.draft})
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      {loading ? (
        <div className="loading-block">Loading your posts...</div>
      ) : visiblePosts.length === 0 ? (
        <div className="empty-state">
          <h3>
            {filter === "all"
              ? "You haven't written any posts yet"
              : `No ${filter} posts yet`}
          </h3>
          <p>Start drafting a new story and publish whenever you're ready.</p>
          <Link to="/write" className="btn btn-primary">
            Write your first post
          </Link>
        </div>
      ) : (
        <div className="my-posts-list">
          {visiblePosts.map((post) => (
            <article key={post.id} className="my-post-row">
              <div className="my-post-info">
                <div className="my-post-title-row">
                  <h3>
                    <Link to={`/posts/${post.id}`}>{post.title}</Link>
                  </h3>
                  <StatusBadge status={post.status} />
                </div>
                <p className="post-card-excerpt" style={{ marginBottom: "0.45rem" }}>
                  {post.excerpt}
                </p>
                <div className="post-card-meta">
                  <span>
                    {post.status === "published"
                      ? `Published ${formatDate(post.publishedAt || post.createdAt)}`
                      : `Last edited ${formatDate(post.updatedAt)}`}
                  </span>
                  {post.tags?.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {post.tags.map((t) => `#${t.name}`).join(" ")}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="my-post-actions">
                <Link
                  to={`/posts/${post.id}`}
                  className="btn btn-secondary btn-sm"
                >
                  <Eye size={14} aria-hidden="true" />
                  View
                </Link>
                <Link
                  to={`/posts/${post.id}/edit`}
                  className="btn btn-secondary btn-sm"
                >
                  <Edit3 size={14} aria-hidden="true" />
                  Edit
                </Link>
                {post.status === "draft" && (
                  <button
                    type="button"
                    className="btn btn-success btn-sm"
                    disabled={busyId === post.id}
                    onClick={() => handlePublish(post.id)}
                  >
                    <Send size={14} aria-hidden="true" />
                    {busyId === post.id ? "Publishing..." : "Publish"}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={busyId === post.id}
                  onClick={() => setDeleteTarget(post)}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete this post?"
          message={`"${deleteTarget.title}" will be permanently deleted.`}
          busy={busyId === deleteTarget.id}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </section>
  );
}

export default MyPostsPage;
