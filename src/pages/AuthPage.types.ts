import type { User } from '../types/domain.ts'

export type AuthPageProps =
    | {
          mode: 'login'
          initialStep?: import('./EmailPage.tsx').EmailMode
          next?: string
          notice?: string
          onAuthenticated?: (user: User) => void
      }
    | { mode: 'signup'; next?: string; onRegistered: (user: User) => void }
