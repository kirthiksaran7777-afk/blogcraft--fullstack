import { useState } from "react";
import { Link } from "react-router-dom";
import { formatDate } from "../utils/formatDate";

function PostCard({ post, onTagClick }) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(post.imageUrl) && !imageFailed;

  return (
    <article className="post-card">
      <Link to={`/posts/${post.id}`} aria-label={post.title}>
        {showImage ? (
          <img
            src={post.imageUrl}
            alt={post.title}
            className="post-card-image"
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="post-card-placeholder" aria-hidden="true">
            {post.title}
          </div>
        )}
      </Link>

      <div className="post-card-body">
        <div className="post-card-meta">
          <span>{post.author?.name || "Unknown author"}</span>
          <span aria-hidden="true">·</span>
          <span>{formatDate(post.publishedAt || post.createdAt)}</span>
        </div>

        <h2 className="post-card-title">
          <Link to={`/posts/${post.id}`}>{post.title}</Link>
        </h2>

        <p className="post-card-excerpt">{post.excerpt}</p>

        {post.tags?.length > 0 && (
          <div className="post-card-tags">
            {post.tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                className="tag-pill"
                onClick={() => onTagClick?.(tag.name)}
              >
                #{tag.name}
              </button>
            ))}
          </div>
        )}

        <div className="post-card-footer">
          <Link to={`/posts/${post.id}`} className="btn btn-secondary btn-sm">
            Read More
          </Link>
        </div>
      </div>
    </article>
  );
}

export default PostCard;
