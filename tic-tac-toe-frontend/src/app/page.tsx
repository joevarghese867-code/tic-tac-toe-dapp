import { WalletButton } from '@/components/wallet/WalletButton'
import GameUi from '@/components/tic-tac-toe/game-ui'

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-100">
      <div className="container mx-auto py-8">
        <GameUi/>
      </div>
    </main>
  )
}