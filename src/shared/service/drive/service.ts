import { APP_MARK, SPREADSHEET_NAME, TEST_SHEET } from '@/shared/config/google/app-file'
import type { AppFile } from '@/shared/config/google/app-file'
import { sheetsService } from '@/shared/service/sheets/service'
import { googleFetch } from '@/shared/service/instance'

const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files'

const FILE_FIELDS = 'id,name,ownedByMe,modifiedTime,appProperties'

type DriveFilesListResponse = {
  files: AppFile[]
}

export const driveService = {
  async findAppFiles(): Promise<AppFile[]> {
    const response = await googleFetch<DriveFilesListResponse>(
      DRIVE_FILES_URL,
      'Não foi possível buscar as planilhas do Junto$ no Drive',
      {
        query: {
          q: "appProperties has { key='app' and value='junto' } and trashed=false",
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

    await sheetsService.renameFirstSheet(file.id, TEST_SHEET)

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
}
