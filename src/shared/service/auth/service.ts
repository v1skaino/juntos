import { googleFetch } from '@/shared/service/instance'
import {
  hasGrantedDriveFileScope,
  preloadGoogleIdentity,
  requestAccessToken,
  revokeAccessToken,
  takeRedirectResult,
} from './google-identity'
import type { RedirectResult } from './oauth-redirect'
import type { StoredToken } from './resolve-stored-token'

// Os dados da conta vêm do próprio Drive (o app só pede o escopo
// `drive.file`, sem `openid`/`email`/`profile`).
const DRIVE_ABOUT_URL = 'https://www.googleapis.com/drive/v3/about'
const DRIVE_ABOUT_FIELDS = 'user(displayName,emailAddress,photoLink)'
const USER_INFO_ERROR = 'Não foi possível obter os dados da conta Google'

type DriveAbout = {
  user?: {
    displayName?: string
    emailAddress?: string
    photoLink?: string
  }
}

export type UserInfo = {
  email: string
  name: string
  picture?: string
}

export const authService = {
  preload(): void {
    preloadGoogleIdentity()
  },
  requestToken(opts: { hint?: string }): Promise<StoredToken> {
    return requestAccessToken(opts)
  },
  takeRedirectResult(): RedirectResult {
    return takeRedirectResult()
  },
  hasRequiredScopes(token: StoredToken): boolean {
    return hasGrantedDriveFileScope(token)
  },
  async getUserInfo(): Promise<UserInfo> {
    const about = await googleFetch<DriveAbout>(DRIVE_ABOUT_URL, USER_INFO_ERROR, {
      query: { fields: DRIVE_ABOUT_FIELDS },
    })

    const email = about.user?.emailAddress
    if (!email) {
      throw new Error(USER_INFO_ERROR)
    }

    const info: UserInfo = { email, name: about.user?.displayName || email }
    if (about.user?.photoLink) {
      info.picture = about.user.photoLink
    }

    return info
  },
  revoke(token: StoredToken): Promise<void> {
    return revokeAccessToken(token.accessToken)
  },
}

export type { RedirectResult, StoredToken }
