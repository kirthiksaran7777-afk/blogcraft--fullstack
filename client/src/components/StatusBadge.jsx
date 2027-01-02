function StatusBadge({ status }) {
  const isPublished = status === "published";
  return (
    <span
      className={`status-badge ${
        isPublished ? "status-published" : "status-draft"
      }`}
    >
      {isPublished ? "Published" : "Draft"}
    </span>
  );
}

export default StatusBadge;
