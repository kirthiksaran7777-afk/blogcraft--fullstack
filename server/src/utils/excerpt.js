function stripMarkdown(text) {
  return String(text || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/[*_~]+/g, "")
    .replace(/^[-*+]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

function createExcerpt(content, maxLength = 155) {
  const plain = stripMarkdown(content);
  if (plain.length <= maxLength) {
    return plain;
  }
  const truncated = plain.slice(0, maxLength);
  const lastSpace = truncated.lastIndexOf(" ");
  const cleanCut = lastSpace > 80 ? truncated.slice(0, lastSpace) : truncated;
  return `${cleanCut.trim()}...`;
}

module.exports = { createExcerpt, stripMarkdown };
