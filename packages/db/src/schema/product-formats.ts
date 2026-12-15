import { boolean, integer, pgTable, uniqueIndex, varchar } from "drizzle-orm/pg-core";

/** Category, e.g. Lip Product, Blush, Eyeshadow */
export const productFormats = pgTable("product_formats", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: varchar("name").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
  /** Allows sibling sub-categories with different base types to map after a warning. */
  allowCrossBaseBenchmark: boolean("allow_cross_base_benchmark").notNull().default(false),
});

/** Sub-category, e.g. Lipstick Matte, Liquid Blush */
export const productFormatItems = pgTable(
  "product_format_items",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    productFormatId: integer("product_format_id")
      .notNull()
      .references(() => productFormats.id),
    name: varchar("name").notNull(),
    code: varchar("code", { length: 4 }).notNull().unique() /** SM SG B TG TM TW LM LV V BP BL EM ES */,
    /** Anhydrous / Emulsion / Semisolid / Oil-based / Powder; drives the cross-format warning */
    baseType: varchar("base_type"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [uniqueIndex("product_format_items_product_format_name_uq").on(t.productFormatId, t.name)],
);

export type ProductFormat = typeof productFormats.$inferSelect;
export type NewProductFormat = typeof productFormats.$inferInsert;
export type ProductFormatItem = typeof productFormatItems.$inferSelect;
export type NewProductFormatItem = typeof productFormatItems.$inferInsert;
