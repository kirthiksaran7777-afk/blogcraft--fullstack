const { z } = require("zod");

const tagIdParamSchema = z.object({
  id: z.string().uuid("Invalid tag ID"),
});

const tagNameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Tag name is required")
  .max(40, "Tag name must be at most 40 characters")
  .regex(
    /^[a-z0-9][a-z0-9 -]*$/,
    "Tag name may only contain letters, numbers, spaces, and hyphens"
  )
  .transform((val) => val.replace(/\s+/g, "-").replace(/-+/g, "-"));

const createTagSchema = z
  .object({
    name: tagNameSchema,
  })
  .strict();

const updateTagSchema = z
  .object({
    name: tagNameSchema,
  })
  .strict();

module.exports = {
  tagIdParamSchema,
  createTagSchema,
  updateTagSchema,
};
