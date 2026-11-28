import type { MetadataRoute } from "next";

// Required by `output: "export"` (GitHub Pages): metadata routes must be static.
export const dynamic = "force-static";
import { modules } from "@/data/modules";
import { projects } from "@/projects";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://openfoam-case-generator.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages = ["", "/curriculum", "/projects", "/generator", "/tools", "/handbook", "/calculators", "/references", "/studio", "/studio/new", "/templates", "/docs"];

  return [
    ...pages.map((path) => ({
      url: `${BASE_URL}${path}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: path === "" ? 1 : path === "/generator" ? 0.9 : 0.7,
    })),
    ...modules.map((module) => ({
      url: `${BASE_URL}/curriculum/${module.id}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...projects.map((project) => ({
      url: `${BASE_URL}/projects/${project.id}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
