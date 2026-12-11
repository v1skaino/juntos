import { OfflineBanner } from '@/shared/components/offline-banner/offline-banner'
import { UpdatePrompt } from '@/shared/components/update-prompt/update-prompt'

export default function App() {
  return (
    <>
      <OfflineBanner />
      <h1>Junto$</h1>
      <UpdatePrompt />
    </>
  )
}
