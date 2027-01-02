const { z } = require("zod");

const postIdParamSchema = z.object({
  id: z.string().uuid("Invalid post ID"),
});

const imageUrlSchema = z
  .union([z.string().trim(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === "") return null;
    return val;
  })
  .refine(
    (val) => {
      if (val === undefined || val === null) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Image URL must be a valid http or https URL" }
  )
  .refine((val) => !val || val.length <= 1000, {
    message: "Image URL must be at most 1000 characters",
  });

const tagIdsSchema = z
  .array(z.string().uuid("Each tag ID must be a valid UUID"))
  .max(10, "A post can have at most 10 tags")
  .transform((ids) => [...new Set(ids)]);

// Draft creation allows incomplete content; publishing enforces stricter rules below.
// status, user_id, published_at, etc. are rejected via .strict() so publishing only
// happens through PATCH /api/posts/:id/publish.
const createPostSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Title is required")
      .max(150, "Title must be at most 150 characters"),
    content: z
      .string()
      .trim()
      .max(50000, "Content must be at most 50,000 characters")
      .optional()
      .default(""),
    excerpt: z
      .string()
      .trim()
      .max(300, "Excerpt must be at most 300 characters")
      .optional(),
    imageUrl: imageUrlSchema,
    tagIds: tagIdsSchema.optional().default([]),
  })
  .strict();

const updatePostSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Title is required")
      .max(150, "Title must be at most 150 characters")
      .optional(),
    content: z
      .string()
      .trim()
      .max(50000, "Content must be at most 50,000 characters")
      .optional(),
    excerpt: z
      .string()
      .trim()
      .max(300, "Excerpt must be at most 300 characters")
      .optional(),
    imageUrl: imageUrlSchema,
    tagIds: tagIdsSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

const publishablePostSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters to publish")
    .max(150, "Title must be at most 150 characters"),
  content: z
    .string()
    .trim()
    .min(1, "Content cannot be empty when publishing")
    .max(50000, "Content must be at most 50,000 characters"),
});

const listPostsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  tag: z.string().trim().toLowerCase().max(40).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const listMyPostsQuerySchema = z.object({
  status: z.enum(["draft", "published"]).optional(),
});

module.exports = {
  postIdParamSchema,
  createPostSchema,
  updatePostSchema,
  publishablePostSchema,
  listPostsQuerySchema,
  listMyPostsQuerySchema,
};
