"use client";

import { useCallback, useSyncExternalStore } from "react";

const FAV_KEY = "ineedthis-favorites-v1";
const RECENT_KEY = "ineedthis-recent-v1";
const EVENT_NAME = "ineedthis-prefs-change";
const MAX_RECENT = 12;

const EMPTY_LIST: string[] = [];
const cache = new Map<string, { raw: string | null; list: string[] }>();

function readList(key: string): string[] {
  if (typeof window === "undefined") return EMPTY_LIST;
  try {
    const raw = localStorage.getItem(key);
    const prev = cache.get(key);
    if (prev && prev.raw === raw) return prev.list;
    const parsed = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
    cache.set(key, { raw, list });
    return list;
  } catch {
    return EMPTY_LIST;
  }
}

function writeList(key: string, items: string[]) {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(items);
    localStorage.setItem(key, raw);
    cache.set(key, { raw, list: items });
    window.dispatchEvent(new Event(EVENT_NAME));
  } catch {
    /* storage quota or private mode */
  }
}

function subscribe(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT_NAME, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT_NAME, cb);
    window.removeEventListener("storage", cb);
  };
}

export function getFavorites(): string[] {
  return readList(FAV_KEY);
}

export function toggleFavorite(toolId: string): boolean {
  const current = readList(FAV_KEY);
  const exists = current.includes(toolId);
  const next = exists ? current.filter((id) => id !== toolId) : [toolId, ...current];
  writeList(FAV_KEY, next);
  return !exists;
}

export function clearFavorites() {
  writeList(FAV_KEY, []);
}

export function getRecentTools(): string[] {
  return readList(RECENT_KEY);
}

export function recordRecentTool(toolId: string) {
  const current = readList(RECENT_KEY).filter((id) => id !== toolId);
  writeList(RECENT_KEY, [toolId, ...current].slice(0, MAX_RECENT));
}

export function clearRecentTools() {
  writeList(RECENT_KEY, []);
}

export function openCommandPalette() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("ineedthis-open-palette"));
  }
}

const getFavSnapshot = () => readList(FAV_KEY);
const getRecentSnapshot = () => readList(RECENT_KEY);
const getServerSnapshot = () => EMPTY_LIST;

export function useToolPrefs() {
  const favorites = useSyncExternalStore(subscribe, getFavSnapshot, getServerSnapshot);
  const recent = useSyncExternalStore(subscribe, getRecentSnapshot, getServerSnapshot);

  return {
    favorites,
    recent,
    isFavorite: useCallback((id: string) => favorites.includes(id), [favorites]),
    toggleFavorite: useCallback((id: string) => toggleFavorite(id), []),
    recordRecent: useCallback((id: string) => recordRecentTool(id), []),
    clearFavorites: useCallback(() => clearFavorites(), []),
    clearRecent: useCallback(() => clearRecentTools(), []),
  };
}
