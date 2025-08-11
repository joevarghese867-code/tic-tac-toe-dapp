'use client'

import { Program, AnchorProvider } from '@coral-xyz/anchor'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { PublicKey, SystemProgram, SendTransactionError, Keypair, Transaction } from '@solana/web3.js'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import BN from 'bn.js'
import { useCluster } from '../cluster/cluster-data-access'
import { useAnchorProvider } from '../solana/solana-provider'
import { useTransactionToast } from '../use-transaction-toast'
import { toast } from 'sonner'
import { IDL, PROGRAM_ID} from '../../lib/idl'

// Configuration constants
const LAMPORTS_PER_SOL = 1_000_000_000
const NETWORK_DELAYS = {
  devnet: {
    vault: 2000,    // Increased delays for devnet
    game: 1500,     
    move: 1000,     
  },
  mainnet: {
    vault: 0,
    game: 0,
    move: 0,
  }
}

function getTicTacToeProgram(provider: AnchorProvider) {
  return new Program(IDL, provider);
}

function getTicTacToeProgramId(): PublicKey {
  return new PublicKey(PROGRAM_ID)
}

// Helper function to get appropriate delay
function getNetworkDelay(cluster: any, operation: 'vault' | 'game' | 'move') {
  const network = cluster.network as 'devnet' | 'mainnet'
  return NETWORK_DELAYS[network]?.[operation] || 0
}

// Enhanced error handling function
async function handleTransactionError(error: any, operation: string, connection: any) {
  console.error(`${operation} error:`, error)
  
  if (error instanceof SendTransactionError) {
    // Try to get detailed logs
    try {
      const logs = await error.getLogs(connection)
      console.log('Transaction logs:', logs)
      
      // Check if transaction actually succeeded despite the error
      if (logs && logs.some((log: string) => log.includes('success') || log.includes('Success'))) {
        toast.success(`${operation} completed successfully (despite error message)`)
        return { success: true, error }
      }
    } catch (logError) {
      console.warn('Could not get transaction logs:', logError)
    }
    
    // Handle specific error cases
    if (error.message.includes('already been processed')) {
      toast.warning(`${operation} may have completed - please check your balance`)
      return { success: true, error } // Treat as success for UI purposes
    }
    
    toast.error(`Transaction failed: ${error.message}`)
  } else if (error.message?.includes('User rejected the request')) {
    toast.error('Transaction cancelled by user')
  } else {
    toast.error(`${operation} failed: ${error.message}`)
  }
  
  return { success: false, error }
}

export function useTicTacToeProgram() {
  const { connection } = useConnection()
  const { cluster } = useCluster()
  const transactionToast = useTransactionToast()
  const provider = useAnchorProvider()
  const programId = useMemo(() => getTicTacToeProgramId(), [cluster.network])
  const program = useMemo(() => getTicTacToeProgram(provider), [provider])

  // Derive PDAs
  const vaultPda = useMemo(() => {
    const [pda] = PublicKey.findProgramAddressSync(
      [Buffer.from('global_vault')],
      programId
    )
    return pda
  }, [programId])

  const gameStatePda = useMemo(() => {
    if (!provider.wallet?.publicKey) return null
    const [pda] = PublicKey.findProgramAddressSync(
      [Buffer.from('game_state'), provider.wallet.publicKey.toBuffer()],
      programId
    )
    return pda
  }, [programId, provider.wallet?.publicKey])

  return {
    program,
    programId,
    vaultPda,
    gameStatePda,
    cluster,
  }
}

export function useTicTacToeVault() {
  const { program, vaultPda, cluster } = useTicTacToeProgram()
  const { publicKey } = useWallet()
  const transactionToast = useTransactionToast()
  const { connection } = useConnection()
  const queryClient = useQueryClient()

  // Fetch vault data
  const vaultQuery = useQuery({
    queryKey: ['tic-tac-toe', 'vault', vaultPda.toString()],
    queryFn: async () => {
      try {
        const vault = await (program.account as any).vault.fetch(vaultPda)
        return {
          ...vault,
          totalAmount: vault.totalAmount.toNumber(),
        }
      } catch (error) {
        console.log('Vault not found or not initialized:', error)
        return null
      }
    },
    enabled: !!program && !!vaultPda,
    retry: 2,
  })

  // Initialize vault with better error handling
  const initializeVault = useMutation({
    mutationKey: ['tic-tac-toe', 'initialize-vault'],
    mutationFn: async () => {
      if (!publicKey) throw new Error('Wallet not connected')

      try {
        // Add a small random delay to prevent replay issues
        await new Promise(resolve => setTimeout(resolve, Math.random() * 1000))

        const signature = await program.methods
          .initializeVault()
          .accounts({
            owner: publicKey,
            vault: vaultPda,
            systemProgram: SystemProgram.programId,
          })
          .rpc({
            commitment: 'confirmed', // Wait for confirmation
            skipPreflight: false,
            maxRetries: 3,
          })

        return signature
      } catch (error) {
        const result = await handleTransactionError(error, 'Initialize vault', connection)
        if (!result.success) {
          throw error
        }
        return 'completed-with-error' // Return a placeholder for successful completion
      }
    },
    onSuccess: async (signature) => {
      if (signature !== 'completed-with-error') {
        transactionToast(signature)
      }
      
      const delay = getNetworkDelay(cluster, 'vault')
      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
      
      // Force refresh vault data
      await queryClient.invalidateQueries({ queryKey: ['tic-tac-toe', 'vault'] })
      
      // Additional refetch after delay for devnet
      if (cluster.network === 'devnet') {
        setTimeout(() => {
          queryClient.refetchQueries({ queryKey: ['tic-tac-toe', 'vault'] })
        }, 3000)
      }
    },
    onError: (error) => {
      // Error already handled in mutationFn
    },
  })

  // Deposit with better error handling
  const deposit = useMutation({
    mutationKey: ['tic-tac-toe', 'deposit'],
    mutationFn: async ({ amount }: { amount: number }) => {
      if (!publicKey) throw new Error('Wallet not connected')
      if (amount <= 0) throw new Error('Amount must be greater than 0')

      const amountLamports = Math.floor(amount * LAMPORTS_PER_SOL)

      try {
        // Add random delay to prevent replay issues
        await new Promise(resolve => setTimeout(resolve, Math.random() * 1000))

        const signature = await program.methods
          .deposit(new BN(amountLamports))
          .accounts({
            authority: vaultPda,
            owner: publicKey,
            vault: vaultPda,
            systemProgram: SystemProgram.programId,
          })
          .rpc({
            commitment: 'confirmed',
            skipPreflight: false,
            maxRetries: 3,
          })

        return signature
      } catch (error) {
        const result = await handleTransactionError(error, 'Deposit', connection)
        if (!result.success) {
          throw error
        }
        return 'completed-with-error'
      }
    },
    onSuccess: async (signature) => {
      if (signature !== 'completed-with-error') {
        transactionToast(signature)
      }
      
      const delay = getNetworkDelay(cluster, 'vault')
      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
      
      await queryClient.invalidateQueries({ queryKey: ['tic-tac-toe', 'vault'] })
      
      if (cluster.network === 'devnet') {
        setTimeout(() => {
          queryClient.refetchQueries({ queryKey: ['tic-tac-toe', 'vault'] })
        }, 3000)
      }
    },
    onError: (error) => {
      // Error already handled in mutationFn
    },
  })

  // Withdraw with better error handling
  const withdraw = useMutation({
    mutationKey: ['tic-tac-toe', 'withdraw'],
    mutationFn: async ({ amount }: { amount: number }) => {
      if (!publicKey) throw new Error('Wallet not connected')
      if (amount <= 0) throw new Error('Amount must be greater than 0')

      const amountLamports = Math.floor(amount * LAMPORTS_PER_SOL)

      try {
        await new Promise(resolve => setTimeout(resolve, Math.random() * 1000))

        const signature = await program.methods
          .withdraw(new BN(amountLamports))
          .accounts({
            authority: vaultPda,
            owner: publicKey,
            vault: vaultPda,
            systemProgram: SystemProgram.programId,
          })
          .rpc({
            commitment: 'confirmed',
            skipPreflight: false,
            maxRetries: 3,
          })

        return signature
      } catch (error) {
        const result = await handleTransactionError(error, 'Withdraw', connection)
        if (!result.success) {
          throw error
        }
        return 'completed-with-error'
      }
    },
    onSuccess: async (signature) => {
      if (signature !== 'completed-with-error') {
        transactionToast(signature)
      }
      
      const delay = getNetworkDelay(cluster, 'vault')
      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
      
      await queryClient.invalidateQueries({ queryKey: ['tic-tac-toe', 'vault'] })
      
      if (cluster.network === 'devnet') {
        setTimeout(() => {
          queryClient.refetchQueries({ queryKey: ['tic-tac-toe', 'vault'] })
        }, 3000)
      }
    },
    onError: (error) => {
      // Error already handled in mutationFn
    },
  })

  return {
    vault: vaultQuery.data,
    isLoading: vaultQuery.isLoading,
    error: vaultQuery.error,
    initializeVault,
    deposit,
    withdraw,
  }
}

export function useTicTacToeGame() {
  const { program, gameStatePda, vaultPda, cluster } = useTicTacToeProgram()
  const { publicKey } = useWallet()
  const { connection } = useConnection()
  const transactionToast = useTransactionToast()
  const queryClient = useQueryClient()

  // Fetch game state
  const gameQuery = useQuery({
    queryKey: ['tic-tac-toe', 'game', gameStatePda?.toString()],
    queryFn: async () => {
      if (!gameStatePda) return null
      
      try {
        const gameState = await (program.account as any).gameState.fetch(gameStatePda)
        return {
          ...gameState,
          board: gameState.board as number[],
          turn: gameState.turn as number,
          result: gameState.result as number,
          lastMoveTimestamp: gameState.lastMoveTimestamp.toNumber(),
          createdAt: gameState.createdAt.toNumber(),
        }
      } catch (error) {
        console.log('Game not found or not initialized:', error)
        return null
      }
    },
    enabled: !!program && !!gameStatePda,
    refetchInterval: 5000,
    retry: 2,
  })

  // Initialize game with better error handling
  const initializeGame = useMutation({
    mutationKey: ['tic-tac-toe', 'initialize-game'],
    mutationFn: async () => {
      if (!publicKey || !gameStatePda) throw new Error('Wallet not connected or game PDA not available')

      try {
        await new Promise(resolve => setTimeout(resolve, Math.random() * 1000))

        const signature = await program.methods
          .initializeGame()
          .accounts({
            player: publicKey,
            authority: vaultPda,
            gameState: gameStatePda,
            vault: vaultPda,
            systemProgram: SystemProgram.programId,
          })
          .rpc({
            commitment: 'confirmed',
            skipPreflight: false,
            maxRetries: 3,
          })

        return signature
      } catch (error) {
        const result = await handleTransactionError(error, 'Initialize game', connection)
        if (!result.success) {
          throw error
        }
        return 'completed-with-error'
      }
    },
    onSuccess: async (signature) => {
      if (signature !== 'completed-with-error') {
        transactionToast(signature)
      }
      
      const delay = getNetworkDelay(cluster, 'game')
      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
      
      await queryClient.invalidateQueries({ queryKey: ['tic-tac-toe', 'game'] })
      await queryClient.invalidateQueries({ queryKey: ['tic-tac-toe', 'vault'] })
      
      if (cluster.network === 'devnet') {
        setTimeout(() => {
          queryClient.refetchQueries({ queryKey: ['tic-tac-toe', 'game'] })
          queryClient.refetchQueries({ queryKey: ['tic-tac-toe', 'vault'] })
        }, 3000)
      }
    },
    onError: (error) => {
      // Error already handled in mutationFn
    },
  })

  // Player move with better error handling
  const playerMove = useMutation({
    mutationKey: ['tic-tac-toe', 'player-move'],
    mutationFn: async ({ position }: { position: number }) => {
      if (!publicKey || !gameStatePda) throw new Error('Wallet not connected or game not initialized')

      if (position < 0 || position > 8) {
        throw new Error('Invalid position. Must be between 0 and 8.')
      }

      try {
        const signature = await program.methods
          .playerMove(position)
          .accounts({
            player: publicKey,
            gameState: gameStatePda,
          })
          .rpc({
            commitment: 'confirmed',
            skipPreflight: false,
            maxRetries: 3,
          })

        return signature
      } catch (error) {
        const result = await handleTransactionError(error, 'Player move', connection)
        if (!result.success) {
          throw error
        }
        return 'completed-with-error'
      }
    },
    onSuccess: async (signature) => {
      if (signature !== 'completed-with-error') {
        transactionToast(signature)
      }
      
      const delay = getNetworkDelay(cluster, 'move')
      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
      
      await queryClient.invalidateQueries({ queryKey: ['tic-tac-toe', 'game'] })
      
      // Trigger computer move after a delay if game is still ongoing
      setTimeout(() => {
        const currentGame = queryClient.getQueryData(['tic-tac-toe', 'game', gameStatePda?.toString()])
        if (currentGame && (currentGame as any).turn === 2 && (currentGame as any).result === 0) {
          computerMove.mutate()
        }
      }, 2000) // Increased delay for devnet
    },
    onError: (error) => {
      // Error already handled in mutationFn
    },
  })

  // Computer move with better error handling
  const computerMove = useMutation({
    mutationKey: ['tic-tac-toe', 'computer-move'],
    mutationFn: async () => {
      if (!publicKey || !gameStatePda) throw new Error('Wallet not connected or game not initialized')

      try {
        const signature = await program.methods
          .computerMove()
          .accounts({
            player: publicKey,
            gameState: gameStatePda,
            vault: vaultPda
          })
          .rpc({
            commitment: 'confirmed',
            skipPreflight: false,
            maxRetries: 3,
          })

        return signature
      } catch (error) {
        const result = await handleTransactionError(error, 'Computer move', connection)
        if (!result.success) {
          throw error
        }
        return 'completed-with-error'
      }
    },
    onSuccess: async (signature) => {
      if (signature !== 'completed-with-error') {
        transactionToast(signature)
      }
      
      const delay = getNetworkDelay(cluster, 'move')
      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
      
      await queryClient.invalidateQueries({ queryKey: ['tic-tac-toe', 'game'] })
    },
    onError: (error) => {
      // Error already handled in mutationFn
    },
  })

  // Claim timeout with better error handling
  const claimTimeout = useMutation({
    mutationKey: ['tic-tac-toe', 'claim-timeout'],
    mutationFn: async () => {
      if (!publicKey || !gameStatePda) throw new Error('Wallet not connected or game not initialized')

      try {
        await new Promise(resolve => setTimeout(resolve, Math.random() * 1000))

        const signature = await program.methods
          .claimTimeout()
          .accounts({
            claimer: publicKey,
            gameState: gameStatePda,
          })
          .rpc({
            commitment: 'confirmed',
            skipPreflight: false,
            maxRetries: 3,
          })

        return signature
      } catch (error) {
        const result = await handleTransactionError(error, 'Claim timeout', connection)
        if (!result.success) {
          throw error
        }
        return 'completed-with-error'
      }
    },
    onSuccess: async (signature) => {
      if (signature !== 'completed-with-error') {
        transactionToast(signature)
      }
      
      const delay = getNetworkDelay(cluster, 'game')
      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
      
      await queryClient.invalidateQueries({ queryKey: ['tic-tac-toe', 'game'] })
    },
    onError: (error) => {
      // Error already handled in mutationFn
    },
  })

  // Claim and close game with better error handling
  const claimAndCloseGame = useMutation({
    mutationKey: ['tic-tac-toe', 'claim-and-close'],
    mutationFn: async () => {
      if (!publicKey || !gameStatePda) throw new Error('Wallet not connected or game not initialized')

      try {
        await new Promise(resolve => setTimeout(resolve, Math.random() * 1000))

        const signature = await program.methods
          .claimAndCloseGameState()
          .accounts({
            player: publicKey,
            authority: vaultPda,
            gameState: gameStatePda,
            vault: vaultPda,
            systemProgram: SystemProgram.programId,
          })
          .rpc({
            commitment: 'confirmed',
            skipPreflight: false,
            maxRetries: 3,
          })

        return signature
      } catch (error) {
        const result = await handleTransactionError(error, 'Claim and close game', connection)
        if (!result.success) {
          throw error
        }
        return 'completed-with-error'
      }
    },
    onSuccess: async (signature) => {
      if (signature !== 'completed-with-error') {
        transactionToast(signature)
      }
      
      const delay = getNetworkDelay(cluster, 'game')
      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
      
      await queryClient.invalidateQueries({ queryKey: ['tic-tac-toe', 'game'] })
      await queryClient.invalidateQueries({ queryKey: ['tic-tac-toe', 'vault'] })
      
      if (cluster.network === 'devnet') {
        setTimeout(() => {
          queryClient.refetchQueries({ queryKey: ['tic-tac-toe', 'game'] })
          queryClient.refetchQueries({ queryKey: ['tic-tac-toe', 'vault'] })
        }, 3000)
      }
    },
    onError: (error) => {
      // Error already handled in mutationFn
    },
  })

  // Helper functions
  const isGameOver = (game: any) => {
    return game && game.result !== 0
  }

  const getGameStatus = (game: any) => {
    if (!game) return 'No game'
    
    switch (game.result) {
      case 0: return 'Ongoing'
      case 1: return 'Player won'
      case 2: return 'Computer won'  
      case 3: return 'Draw'
      case 4: return 'Timeout'
      default: return 'Unknown'
    }
  }

  const canPlayerMove = (game: any) => {
    return game && game.result === 0 && game.turn === 1
  }

  const canClaimTimeout = (game: any) => {
    if (!game || game.result !== 0) return false
    
    const currentTime = Math.floor(Date.now() / 1000)
    const timeSinceLastMove = currentTime - game.lastMoveTimestamp
    
    return timeSinceLastMove > 300 // 5 minutes in seconds
  }

  const canClaimReward = (game: any) => {
    if (!game) return false
    
    return game.result === 1 || game.result === 2 || game.result === 3 || game.result === 4
  }

  const getTimeRemaining = (game: any) => {
    if (!game || game.result !== 0) return 0
    
    const currentTime = Math.floor(Date.now() / 1000)
    const timeElapsed = currentTime - game.lastMoveTimestamp
    const timeRemaining = Math.max(0, 300 - timeElapsed)
    
    return timeRemaining
  }

  return {
    game: gameQuery.data,
    isLoading: gameQuery.isLoading,
    error: gameQuery.error,
    initializeGame,
    playerMove,
    computerMove,
    claimTimeout,
    claimAndCloseGame,
    // Helper functions
    isGameOver,
    getGameStatus,
    canPlayerMove,
    canClaimTimeout,
    canClaimReward,
    getTimeRemaining,
  }
}

// Combined hook for easy access to all functionality
export function useTicTacToe() {
  const vault = useTicTacToeVault()
  const game = useTicTacToeGame()
  const program = useTicTacToeProgram()

  return {
    ...program,
    vault,
    game,
  }
}