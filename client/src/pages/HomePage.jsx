import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { postsApi } from "../api/posts.api";
import { tagsApi } from "../api/tags.api";
import SearchBar from "../components/SearchBar";
import TagFilterBar from "../components/TagFilterBar";
import PostCard from "../components/PostCard";

function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSearch = searchParams.get("search") || "";
  const activeTag = searchParams.get("tag") || "";
  const activePage = Math.max(1, Number(searchParams.get("page")) || 1);

  const [searchInput, setSearchInput] = useState(activeSearch);
  const [posts, setPosts] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [tags, setTags] = useState([]);
  const requestKey = `${activeSearch}|${activeTag}|${activePage}`;
  const [resolvedKey, setResolvedKey] = useState("");
  const [errorState, setErrorState] = useState({ key: "", message: "" });
  const loading = resolvedKey !== requestKey;
  const error = errorState.key === requestKey ? errorState.message : "";

  // Debounce search input into URL query param
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      if (trimmed === activeSearch) return;
      const next = new URLSearchParams(searchParams);
      if (trimmed) {
        next.set("search", trimmed);
      } else {
        next.delete("search");
      }
      next.delete("page");
      setSearchParams(next, { replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, activeSearch, searchParams, setSearchParams]);

  useEffect(() => {
    let active = true;
    tagsApi
      .list()
      .then((data) => {
        if (active) setTags(data.tags || []);
      })
      .catch(() => {
        // Keep home feed usable even if tag counts fail
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    postsApi
      .listPublished(
        {
          search: activeSearch || undefined,
          tag: activeTag || undefined,
          page: activePage,
          limit: 12,
        },
        controller.signal
      )
      .then((data) => {
        setPosts(data.posts || []);
        setPagination(
          data.pagination || { page: 1, totalPages: 1, total: 0 }
        );
        setErrorState({ key: requestKey, message: "" });
        setResolvedKey(requestKey);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setErrorState({
          key: requestKey,
          message: err.message || "Failed to load blog posts.",
        });
        setResolvedKey(requestKey);
      });

    return () => controller.abort();
  }, [activeSearch, activeTag, activePage, requestKey]);

  function handleSelectTag(tagName) {
    const next = new URLSearchParams(searchParams);
    if (tagName) {
      next.set("tag", tagName);
    } else {
      next.delete("tag");
    }
    next.delete("page");
    setSearchParams(next);
  }

  function handlePageChange(nextPage) {
    const next = new URLSearchParams(searchParams);
    if (nextPage > 1) {
      next.set("page", String(nextPage));
    } else {
      next.delete("page");
    }
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <section>
      <div className="hero">
        <h1>Welcome to BlogCraft</h1>
        <p>Share your thoughts and stories.</p>
        <SearchBar
          value={searchInput}
          onChange={setSearchInput}
          placeholder="Search posts by title or content..."
        />
      </div>

      <TagFilterBar
        tags={tags}
        activeTag={activeTag}
        onSelect={handleSelectTag}
      />

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="loading-block">Loading published posts...</div>
      ) : posts.length === 0 ? (
        <div className="empty-state">
          <h3>No matching posts found</h3>
          <p>
            {activeSearch || activeTag
              ? "Try clearing your search or selecting another topic."
              : "Be the first to publish a story on BlogCraft."}
          </p>
          {activeSearch || activeTag ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSearchInput("");
                setSearchParams({});
              }}
            >
              Clear filters
            </button>
          ) : (
            <Link to="/write" className="btn btn-primary">
              Write a post
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="posts-grid">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onTagClick={handleSelectTag}
              />
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="pagination">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={pagination.page <= 1}
                onClick={() => handlePageChange(pagination.page - 1)}
              >
                Previous
              </button>
              <span className="post-card-meta">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => handlePageChange(pagination.page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default HomePage;
