import { googleFetch } from '@/shared/service/instance'
import {
  REQUIRED_SCOPES,
  hasGrantedDriveFileScope,
  requestAccessToken,
  revokeAccessToken,
} from './google-identity'
import type { StoredToken } from './resolve-stored-token'

const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo'

export type UserInfo = {
  email: string
  name: string
  picture?: string
}

export const authService = {
  requestToken(opts: { hint?: string }): Promise<StoredToken> {
    return requestAccessToken(opts)
  },
  hasRequiredScopes(token: StoredToken): boolean {
    return hasGrantedDriveFileScope(token)
  },
  getUserInfo(): Promise<UserInfo> {
    return googleFetch<UserInfo>(USERINFO_URL, 'Não foi possível obter os dados da conta Google')
  },
  revoke(token: StoredToken): Promise<void> {
    return revokeAccessToken(token.accessToken)
  },
}

export { REQUIRED_SCOPES }
export type { StoredToken }
