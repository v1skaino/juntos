import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { migrarParaV2 } from '@/shared/service/contas/migracao'
import { configureGoogleApi } from '@/shared/service/instance'
import { driveService } from '@/shared/service/drive/service'

vi.mock('@/shared/service/contas/migracao', () => ({
  migrarParaV2: vi.fn(),
}))

function makeResponse(body: unknown, status = 200): Response {
  return {
    status,
    ok: status < 400,
    json: () => Promise.resolve(body),
  } as Response
}

describe('driveService', () => {
  beforeEach(() => {
    configureGoogleApi({ getAccessToken: () => 'tok', onUnauthorized: () => undefined })
    vi.stubGlobal('fetch', vi.fn())
    vi.mocked(migrarParaV2).mockReset().mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('findAppFiles envia a busca pela marca do app e ignora a lixeira', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse({ files: [] }))

    await driveService.findAppFiles()

    const [url] = vi.mocked(fetch).mock.calls[0]
    const requestUrl = new URL(url as string)

    expect(requestUrl.origin + requestUrl.pathname).toBe(
      'https://www.googleapis.com/drive/v3/files',
    )
    expect(requestUrl.searchParams.get('q')).toBe(
      "appProperties has { key='app' and value='junto' } and trashed=false",
    )
    expect(requestUrl.searchParams.get('fields')).toBe(
      'files(id,name,ownedByMe,modifiedTime,appProperties)',
    )
    expect(requestUrl.searchParams.get('spaces')).toBe('drive')
    expect(requestUrl.searchParams.get('pageSize')).toBe('100')
  })

  it('findAppFiles devolve os arquivos encontrados', async () => {
    const files = [{ id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }]
    vi.mocked(fetch).mockResolvedValue(makeResponse({ files }))

    const result = await driveService.findAppFiles()

    expect(result).toEqual(files)
  })

  it('getFile busca pelo id com os campos sem o wrapper files()', async () => {
    const file = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    vi.mocked(fetch).mockResolvedValue(makeResponse(file))

    const result = await driveService.getFile('1')

    const [url] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe(
      'https://www.googleapis.com/drive/v3/files/1?fields=id%2Cname%2CownedByMe%2CmodifiedTime%2CappProperties',
    )
    expect(result).toEqual(file)
  })

  it('createAppSpreadsheet cria o arquivo só com a marca `app`, renomeia a primeira aba, garante a estrutura v2 e só então marca schemaVersion 2', async () => {
    const file = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    vi.mocked(fetch)
      .mockResolvedValueOnce(makeResponse(file))
      .mockResolvedValueOnce(makeResponse({}))

    const result = await driveService.createAppSpreadsheet('2026-12-12', 'lucas@x.com')

    expect(result).toEqual({ ...file, appProperties: { schemaVersion: '2' } })
    expect(fetch).toHaveBeenCalledTimes(2)

    const [createUrl, createInit] = vi.mocked(fetch).mock.calls[0]
    expect(createUrl).toBe(
      'https://www.googleapis.com/drive/v3/files?fields=id%2Cname%2CownedByMe%2CmodifiedTime%2CappProperties',
    )
    expect(createInit?.method).toBe('POST')
    expect(JSON.parse(createInit?.body as string)).toEqual({
      mimeType: 'application/vnd.google-apps.spreadsheet',
      name: 'Junto$',
      appProperties: { app: 'junto' },
    })

    const [renameUrl, renameInit] = vi.mocked(fetch).mock.calls[1]
    expect(renameUrl).toBe('https://sheets.googleapis.com/v4/spreadsheets/1:batchUpdate')
    expect(renameInit?.method).toBe('POST')
    expect(JSON.parse(renameInit?.body as string)).toEqual({
      requests: [
        {
          updateSheetProperties: {
            properties: { sheetId: 0, title: 'teste' },
            fields: 'title',
          },
        },
      ],
    })

    expect(migrarParaV2).toHaveBeenCalledWith('1', '2026-12-12', 'lucas@x.com')
  })

  it('se a migração da estrutura v2 falhar, rejeita e não finge schemaVersion 2', async () => {
    const file = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    vi.mocked(fetch)
      .mockResolvedValueOnce(makeResponse(file))
      .mockResolvedValueOnce(makeResponse({}))
    vi.mocked(migrarParaV2).mockRejectedValueOnce(new Error('falha ao migrar'))

    await expect(driveService.createAppSpreadsheet('2026-12-12', 'lucas@x.com')).rejects.toThrow(
      'falha ao migrar',
    )
  })

  it('falha ao renomear a aba apaga a planilha recém-criada e repassa o erro', async () => {
    const file = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }

    vi.mocked(fetch)
      .mockResolvedValueOnce(makeResponse(file))
      .mockRejectedValueOnce(new Error('rede'))
      .mockResolvedValueOnce(makeResponse(undefined, 204))

    await expect(
      driveService.createAppSpreadsheet('2026-12-12', 'lucas@x.com'),
    ).rejects.toMatchObject({
      message: 'Não foi possível renomear a aba da planilha',
    })

    expect(fetch).toHaveBeenCalledTimes(3)

    const [deleteUrl, deleteInit] = vi.mocked(fetch).mock.calls[2]
    expect(deleteUrl).toBe('https://www.googleapis.com/drive/v3/files/1')
    expect(deleteInit?.method).toBe('DELETE')
  })

  it('se apagar a planilha órfã também falhar, ainda repassa o erro original e avisa no console', async () => {
    const file = { id: '1', name: 'Junto$', ownedByMe: true, modifiedTime: 't' }
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    vi.mocked(fetch)
      .mockResolvedValueOnce(makeResponse(file))
      .mockRejectedValueOnce(new Error('rede'))
      .mockRejectedValueOnce(new Error('rede também na exclusão'))

    await expect(
      driveService.createAppSpreadsheet('2026-12-12', 'lucas@x.com'),
    ).rejects.toMatchObject({
      message: 'Não foi possível renomear a aba da planilha',
    })

    expect(warnSpy).toHaveBeenCalled()
    warnSpy.mockRestore()
  })

  it('shareWith compartilha com o e-mail informado e notifica por e-mail', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse({}))

    await driveService.shareWith('1', 'b@b.com')

    const [url, init] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe(
      'https://www.googleapis.com/drive/v3/files/1/permissions?sendNotificationEmail=true',
    )
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual({
      type: 'user',
      role: 'writer',
      emailAddress: 'b@b.com',
    })
  })

  it('listPeople filtra só usuários e manda os fields certos', async () => {
    vi.mocked(fetch).mockResolvedValue(
      makeResponse({
        permissions: [
          { emailAddress: 'a@x.com', displayName: 'Lucas', role: 'owner', type: 'user' },
          { emailAddress: 'b@x.com', displayName: 'Yasmin', role: 'writer', type: 'user' },
          { displayName: 'Qualquer um com o link', role: 'reader', type: 'anyone' },
          { emailAddress: 'grupo@x.com', displayName: 'Um grupo', role: 'reader', type: 'group' },
        ],
      }),
    )

    const result = await driveService.listPeople('1')

    const [url] = vi.mocked(fetch).mock.calls[0]
    const requestUrl = new URL(url as string)

    expect(requestUrl.origin + requestUrl.pathname).toBe(
      'https://www.googleapis.com/drive/v3/files/1/permissions',
    )
    expect(requestUrl.searchParams.get('fields')).toBe(
      'permissions(emailAddress,displayName,role,type)',
    )
    expect(result).toEqual([
      { email: 'a@x.com', name: 'Lucas', role: 'owner' },
      { email: 'b@x.com', name: 'Yasmin', role: 'writer' },
    ])
  })

  it('listPeople mapeia papéis desconhecidos do Drive (commenter, fileOrganizer...) para reader', async () => {
    vi.mocked(fetch).mockResolvedValue(
      makeResponse({
        permissions: [
          { emailAddress: 'a@x.com', displayName: 'Lucas', role: 'commenter', type: 'user' },
          { emailAddress: 'b@x.com', displayName: 'Yasmin', role: 'fileOrganizer', type: 'user' },
          { emailAddress: 'c@x.com', displayName: 'Sem papel', type: 'user' },
        ],
      }),
    )

    const result = await driveService.listPeople('1')

    expect(result).toEqual([
      { email: 'a@x.com', name: 'Lucas', role: 'reader' },
      { email: 'b@x.com', name: 'Yasmin', role: 'reader' },
      { email: 'c@x.com', name: 'Sem papel', role: 'reader' },
    ])
  })
})
