import type { Module } from "@/lib/site/types";
import { modules1 } from "./modules1";
import { modules2 } from "./modules2";

export const modules: Module[] = [...modules1, ...modules2];
export const moduleById = (id: string) => modules.find((m) => m.id === id);
