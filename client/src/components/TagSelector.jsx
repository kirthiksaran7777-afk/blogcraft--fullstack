import { useState } from "react";
import { Plus } from "lucide-react";
import { tagsApi } from "../api/tags.api";

function TagSelector({ availableTags, selectedTagIds, onChange, onTagCreated }) {
  const [newTagName, setNewTagName] = useState("");
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

  function toggleTag(tagId) {
    if (selectedTagIds.includes(tagId)) {
      onChange(selectedTagIds.filter((id) => id !== tagId));
    } else if (selectedTagIds.length < 10) {
      onChange([...selectedTagIds, tagId]);
    } else {
      setError("You can attach up to 10 tags per post.");
    }
  }

  async function handleCreateTag() {
    const trimmed = newTagName.trim();
    if (!trimmed) return;
    setError("");
    setCreating(true);
    try {
      const data = await tagsApi.create(trimmed);
      onTagCreated?.(data.tag);
      if (!selectedTagIds.includes(data.tag.id) && selectedTagIds.length < 10) {
        onChange([...selectedTagIds, data.tag.id]);
      }
      setNewTagName("");
    } catch (err) {
      setError(err.message || "Could not create tag.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="tag-selector">
      <div className="tag-selector-list">
        {availableTags.length === 0 ? (
          <span className="form-hint">No tags yet. Create one below.</span>
        ) : (
          availableTags.map((tag) => {
            const active = selectedTagIds.includes(tag.id);
            return (
              <button
                key={tag.id}
                type="button"
                className={`tag-pill${active ? " active" : ""}`}
                onClick={() => toggleTag(tag.id)}
                aria-pressed={active}
              >
                #{tag.name}
              </button>
            );
          })
        )}
      </div>

      <div className="tag-create-row">
        <input
          type="text"
          className="form-input"
          value={newTagName}
          onChange={(event) => setNewTagName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              handleCreateTag();
            }
          }}
          placeholder="Add new tag (e.g. react)"
          aria-label="New tag name"
          maxLength={40}
        />
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleCreateTag}
          disabled={creating || !newTagName.trim()}
        >
          <Plus size={15} aria-hidden="true" />
          Add
        </button>
      </div>
      {error && <div className="form-error">{error}</div>}
    </div>
  );
}

export default TagSelector;
