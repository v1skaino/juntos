import { environment } from '@/shared/config/environment/environment'

const API_SCRIPT_URL = 'https://apis.google.com/js/api.js'
const PICKER_LIBRARY_NAME = 'picker'

type PickerResponse = {
  action: string
  docs?: Array<{ id: string }>
}

type Picker = {
  setVisible(visible: boolean): void
}

type PickerBuilder = {
  addView(viewId: string): PickerBuilder
  setOAuthToken(token: string): PickerBuilder
  setDeveloperKey(key: string): PickerBuilder
  setAppId(appId: string): PickerBuilder
  setOrigin(origin: string): PickerBuilder
  setCallback(callback: (response: PickerResponse) => void): PickerBuilder
  build(): Picker
}

// Shape mínimo do `window` usado pelo Picker do Google, obtido via cast local
// (em vez de ampliar o `Window` global): evita colidir com o `google` já
// declarado globalmente em `shared/service/auth/google-identity.ts` (que tem
// outro formato, para o login).
type PickerWindow = {
  gapi?: {
    load(api: string, callback: () => void): void
  }
  google?: {
    picker: {
      PickerBuilder: new () => PickerBuilder
      ViewId: { SPREADSHEETS: string }
      Action: { PICKED: string; CANCEL: string }
    }
  }
}

function getPickerWindow(): PickerWindow {
  return window as unknown as PickerWindow
}

let apiScriptPromise: Promise<void> | null = null

// Carrega `api.js` uma única vez, mesmo chamado várias vezes seguidas.
function loadApiScript(): Promise<void> {
  if (getPickerWindow().gapi) {
    return Promise.resolve()
  }

  if (apiScriptPromise) {
    return apiScriptPromise
  }

  apiScriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = API_SCRIPT_URL
    script.async = true
    script.defer = true
    script.onload = (): void => resolve()
    script.onerror = (): void => {
      apiScriptPromise = null
      reject(new Error('Não foi possível carregar o seletor de arquivos do Google'))
    }
    document.head.appendChild(script)
  })

  return apiScriptPromise
}

let pickerLibraryPromise: Promise<void> | null = null

// Carrega a biblioteca `picker` do `gapi` uma única vez.
function loadPickerLibrary(): Promise<void> {
  const pickerWindow = getPickerWindow()

  if (pickerWindow.google?.picker) {
    return Promise.resolve()
  }

  if (pickerLibraryPromise) {
    return pickerLibraryPromise
  }

  pickerLibraryPromise = new Promise<void>((resolve) => {
    pickerWindow.gapi?.load(PICKER_LIBRARY_NAME, () => resolve())
  })

  return pickerLibraryPromise
}

async function ensurePickerReady(): Promise<void> {
  await loadApiScript()
  await loadPickerLibrary()
}

export const pickerService = {
  // Abre o Google Picker para o usuário escolher uma planilha do Drive.
  // Resolve com o id do arquivo escolhido, ou `null` se o usuário cancelar.
  async pickSpreadsheet(accessToken: string): Promise<string | null> {
    await ensurePickerReady()

    const google = getPickerWindow().google
    if (!google) {
      throw new Error('Não foi possível carregar o seletor de arquivos do Google')
    }

    return new Promise<string | null>((resolve) => {
      const picker = new google.picker.PickerBuilder()
        .addView(google.picker.ViewId.SPREADSHEETS)
        .setOAuthToken(accessToken)
        .setDeveloperKey(environment.googleApiKey)
        .setAppId(environment.googleAppId)
        .setOrigin(`${window.location.protocol}//${window.location.host}`)
        .setCallback((response: PickerResponse) => {
          if (response.action === google.picker.Action.PICKED) {
            resolve(response.docs?.[0]?.id ?? null)
          } else if (response.action === google.picker.Action.CANCEL) {
            resolve(null)
          }
        })
        .build()

      picker.setVisible(true)
    })
  },
}
