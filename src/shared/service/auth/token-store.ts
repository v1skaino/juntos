import { safeStorage } from '@/shared/utils/safe-storage'
import { resolveStoredToken } from './resolve-stored-token'
import type { StoredToken } from './resolve-stored-token'

const STORAGE_KEY = 'junto:token'

export const tokenStore = {
  load(now: number): StoredToken | null {
    return resolveStoredToken(safeStorage.get(STORAGE_KEY), now)
  },
  save(token: StoredToken): void {
    safeStorage.set(STORAGE_KEY, JSON.stringify(token))
  },
  clear(): void {
    safeStorage.remove(STORAGE_KEY)
  },
}

export type { StoredToken }
