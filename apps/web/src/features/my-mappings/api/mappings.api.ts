import type { MappingFolderInput } from "@color-bank-hub/contracts/mapping";
import { del, patch, post, put } from "@/lib/http";

export function deleteMapping(id: string) {
  return del<{ id: string }>(`/mappings/${id}`);
}

export function moveToFolder(id: string, folderId: string | null) {
  return put<{ id: string }>(`/mappings/${id}/folder`, { folderId });
}

export function createFolder(body: MappingFolderInput) {
  return post<{ id: string; name: string }>("/mapping-folders", body);
}

export function renameFolder(id: string, body: MappingFolderInput) {
  return patch<{ id: string; name: string }>(`/mapping-folders/${id}`, body);
}

export function deleteFolder(id: string) {
  return del<{ id: string }>(`/mapping-folders/${id}`);
}
