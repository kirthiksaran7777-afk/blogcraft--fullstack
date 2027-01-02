function TagFilterBar({ tags, activeTag, onSelect }) {
  if (!tags || tags.length === 0) return null;

  return (
    <div className="tag-filter-bar" role="group" aria-label="Filter by tag">
      <button
        type="button"
        className={`tag-pill${!activeTag ? " active" : ""}`}
        onClick={() => onSelect("")}
      >
        All Topics
      </button>
      {tags.map((tag) => (
        <button
          key={tag.id}
          type="button"
          className={`tag-pill${activeTag === tag.name ? " active" : ""}`}
          onClick={() => onSelect(activeTag === tag.name ? "" : tag.name)}
        >
          #{tag.name}
          {typeof tag.postCount === "number" && (
            <span className="tag-count">{tag.postCount}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export default TagFilterBar;
