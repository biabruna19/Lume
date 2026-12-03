import { createContext, useContext } from 'react'

export type CloudSyncStatus = 'off' | 'starting' | 'synced' | 'syncing' | 'offline' | 'error'
export type CloudSyncValue = { status: CloudSyncStatus; lastSyncedAt: Date | null; syncNow: () => void }

export const CloudSyncContext = createContext<CloudSyncValue>({ status: 'off', lastSyncedAt: null, syncNow: () => {} })
export const useCloudSync = () => useContext(CloudSyncContext)
