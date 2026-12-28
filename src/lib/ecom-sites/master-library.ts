import {readFile} from "node:fs/promises";
import path from "node:path";
import {STORAGE_ROOT} from "@/lib/storage-root";
import type {Master} from "./masters";

// Les identités et la logistique restent hors du dépôt et des pages publiques.
export async function library():Promise<Master[]>{
  const raw=await readFile(path.join(STORAGE_ROOT,".msgate-cache","ecom-masters-v1.json"),"utf8");
  return JSON.parse(raw);
}
