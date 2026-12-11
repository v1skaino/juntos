import { APP_MARK, SPREADSHEET_NAME, TEST_SHEET } from '@/shared/config/google/app-file'
import type { AppFile } from '@/shared/config/google/app-file'
import { sheetsService } from '@/shared/service/sheets/service'
import { googleFetch } from '@/shared/service/instance'

const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files'

const FILE_FIELDS = 'id,name,ownedByMe,modifiedTime,appProperties'

const PERMISSION_FIELDS = 'permissions(emailAddress,displayName,role,type)'

type DriveFilesListResponse = {
  files: AppFile[]
}

export type DrivePersonRole = 'owner' | 'writer' | 'reader'

export type DrivePerson = {
  email: string
  name: string
  role: DrivePersonRole
}

type DrivePermission = {
  emailAddress?: string
  displayName?: string
  role?: string
  type?: string
}

type DrivePermissionsListResponse = {
  permissions: DrivePermission[]
}

const DRIVE_PERSON_ROLES: readonly DrivePersonRole[] = ['owner', 'writer', 'reader']

// O Drive tem outros papéis (`commenter`, `fileOrganizer`, `organizer`...)
// que a tela de Ajustes não distingue; qualquer um fora dos três conhecidos
// cai em "reader" (o menos permissivo) em vez de um cast sem checagem.
function resolveDrivePersonRole(role: string | undefined): DrivePersonRole {
  return DRIVE_PERSON_ROLES.includes(role as DrivePersonRole) ? (role as DrivePersonRole) : 'reader'
}

export const driveService = {
  async findAppFiles(): Promise<AppFile[]> {
    const response = await googleFetch<DriveFilesListResponse>(
      DRIVE_FILES_URL,
      'Não foi possível buscar as planilhas do Junto$ no Drive',
      {
        query: {
          q: `appProperties has { key='app' and value='${APP_MARK.app}' } and trashed=false`,
          fields: `files(${FILE_FIELDS})`,
          spaces: 'drive',
          pageSize: '100',
        },
      },
    )

    return response.files
  },

  getFile(id: string): Promise<AppFile> {
    return googleFetch<AppFile>(
      `${DRIVE_FILES_URL}/${id}`,
      'Não foi possível obter os dados da planilha',
      { query: { fields: FILE_FIELDS } },
    )
  },

  async createAppSpreadsheet(): Promise<AppFile> {
    const file = await googleFetch<AppFile>(
      DRIVE_FILES_URL,
      'Não foi possível criar a planilha do Junto$',
      {
        method: 'POST',
        query: { fields: FILE_FIELDS },
        body: {
          mimeType: 'application/vnd.google-apps.spreadsheet',
          name: SPREADSHEET_NAME,
          appProperties: APP_MARK,
        },
      },
    )

    try {
      await sheetsService.renameFirstSheet(file.id, TEST_SHEET)
    } catch (err) {
      // O arquivo já foi criado (e marcado) no Drive: se a aba não puder ser
      // renomeada, apaga esse arquivo por conta própria (melhor esforço) em
      // vez de deixar uma planilha marcada "órfã" (sem a aba `teste`, o que
      // quebraria `appendRow`/`readRows`) e arriscar duplicá-la numa nova
      // tentativa.
      try {
        await googleFetch<void>(
          `${DRIVE_FILES_URL}/${file.id}`,
          'Não foi possível apagar a planilha órfã',
          { method: 'DELETE' },
        )
      } catch (deleteErr) {
        console.warn(
          'Falha ao renomear a aba da planilha recém-criada e também ao tentar apagá-la; ela ficou órfã no Drive',
          deleteErr,
        )
      }

      throw err
    }

    return file
  },

  async shareWith(fileId: string, email: string): Promise<void> {
    await googleFetch<void>(
      `${DRIVE_FILES_URL}/${fileId}/permissions`,
      'Não foi possível compartilhar a planilha',
      {
        method: 'POST',
        query: { sendNotificationEmail: 'true' },
        body: { type: 'user', role: 'writer', emailAddress: email },
      },
    )
  },

  async listPeople(fileId: string): Promise<DrivePerson[]> {
    const response = await googleFetch<DrivePermissionsListResponse>(
      `${DRIVE_FILES_URL}/${fileId}/permissions`,
      'Não foi possível obter quem tem acesso à planilha',
      { query: { fields: PERMISSION_FIELDS } },
    )

    return response.permissions
      .filter((permission) => permission.type === 'user')
      .map((permission) => ({
        email: permission.emailAddress ?? '',
        name: permission.displayName ?? '',
        role: resolveDrivePersonRole(permission.role),
      }))
  },
}
