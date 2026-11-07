import { QueryClient } from '@tanstack/react-query'

/** Single instance so sign-out and the inactivity lock can wipe cached data. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
})
