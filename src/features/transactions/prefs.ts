/** Last account used in the form (a UUID, no financial data). Cleared on sign-out. */
const KEY = 'tx.lastAccountId'

export function getLastAccountId(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function setLastAccountId(id: string): void {
  try {
    localStorage.setItem(KEY, id)
  } catch {
    // ignore: only a convenience
  }
}

export function clearTxPrefs(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}
