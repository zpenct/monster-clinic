/**
 * Task 2.4 — SaveStore: localStorage with in-memory fallback; ignore corrupt saves.
 *
 * Stores the RunState under key 'monster-clinic:run'.
 * Falls back to in-memory storage if localStorage is unavailable.
 * Silently ignores corrupt saves.
 *
 * Requirements: 2.5
 */

import type { RunState } from './types';

const STORAGE_KEY = 'monster-clinic:run';

export interface SaveStore {
  save(state: RunState): void;
  load(): RunState | null;
  clear(): void;
}

/**
 * LocalStorage-backed save store with in-memory fallback.
 */
export class LocalSaveStore implements SaveStore {
  private inMemory: RunState | null = null;
  private useLocal: boolean;

  constructor() {
    // Check if localStorage is available
    this.useLocal = this.checkLocalStorage();
  }

  save(state: RunState): void {
    const json = JSON.stringify(state);
    if (this.useLocal) {
      try {
        localStorage.setItem(STORAGE_KEY, json);
      } catch {
        // localStorage full or unavailable; fall back to memory
        this.inMemory = state;
      }
    } else {
      this.inMemory = state;
    }
  }

  load(): RunState | null {
    if (this.useLocal) {
      try {
        const json = localStorage.getItem(STORAGE_KEY);
        if (!json) return this.inMemory ?? null;
        return this.parseRunState(json);
      } catch {
        // Corrupt or unavailable; ignore and return memory fallback
        return this.inMemory ?? null;
      }
    } else {
      return this.inMemory ?? null;
    }
  }

  clear(): void {
    if (this.useLocal) {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    this.inMemory = null;
  }

  private checkLocalStorage(): boolean {
    try {
      const test = '__localStorage_test__';
      localStorage.setItem(test, test);
      localStorage.removeItem(test);
      return true;
    } catch {
      return false;
    }
  }

  private parseRunState(json: string): RunState | null {
    try {
      const obj = JSON.parse(json) as unknown;
      // Basic validation: check for required fields
      if (
        typeof obj === 'object' &&
        obj !== null &&
        'night' in obj &&
        'caseIndex' in obj &&
        'reputation' in obj &&
        'score' in obj
      ) {
        return obj as RunState;
      }
      return null;
    } catch {
      return null;
    }
  }
}
