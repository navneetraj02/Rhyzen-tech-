import { pgTable, serial, text, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export interface BlogAttachment {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  size: number;
  kind: "image" | "file";
}

export const blogEmployeesTable = pgTable("blog_employees", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  role: text("role").notNull(),
  department: text("department").notNull().default("Engineering"),
  badge: text("badge").notNull().default("RHYGEN"),
  avatarUrl: text("avatar_url"),
  passwordHash: text("password_hash"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const blogPostsTable = pgTable("blog_posts", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  excerpt: text("excerpt").notNull(),
  content: text("content").notNull(),
  category: text("category").notNull(),
  tag: text("tag").notNull().default("Team Update"),
  authorName: text("author_name").notNull(),
  authorRole: text("author_role").notNull(),
  authorImage: text("author_image"),
  authorBadge: text("author_badge").notNull().default("RHYGEN"),
  attachments: jsonb("attachments").$type<BlogAttachment[]>().notNull().default([]),
  readTime: text("read_time").notNull().default("3 min read"),
  likes: integer("likes").notNull().default(0),
  status: text("status").notNull().default("published"),
  publishedAt: timestamp("published_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertBlogEmployeeSchema = createInsertSchema(blogEmployeesTable).omit({
  id: true,
  createdAt: true,
});

export const insertBlogPostSchema = createInsertSchema(blogPostsTable).omit({
  id: true,
  publishedAt: true,
  updatedAt: true,
});

export type BlogEmployee = typeof blogEmployeesTable.$inferSelect;
export type InsertBlogEmployee = z.infer<typeof insertBlogEmployeeSchema>;
export type BlogPostRow = typeof blogPostsTable.$inferSelect;
export type InsertBlogPost = z.infer<typeof insertBlogPostSchema>;
