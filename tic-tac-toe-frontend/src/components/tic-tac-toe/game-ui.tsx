'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card'
import { Button } from '../../components/ui/button'
import { Badge } from '../../components/ui/badge'
import { Separator } from '../../components/ui/separator'
import { 
  Play, 
  Clock, 
  Trophy, 
  Coins, 
  RefreshCw, 
  AlertCircle, 
  CheckCircle, 
  Loader2, 
  Crown,
  Timer,
  Zap,
  AlertTriangle,
  History,
  Calendar,
  TrendingUp,
  TrendingDown,
  Minus,
  Award
} from 'lucide-react'
import { useTicTacToeGame, useTicTacToeVault } from '../../components/tic-tac-toe/data-access'
import { useWallet } from '@solana/wallet-adapter-react'

// Define types for game history
interface GameHistoryEntry {
  gameKey: string
  result: number
  timestamp: number
  endedAt: number
  board: number[]
  playerMoves: number[]
  computerMoves: number[]
}

const TicTacToeMainUI = () => {
  const { publicKey, connected } = useWallet()
  const { vault } = useTicTacToeVault()
  const {
    game,
    isLoading,
    error,
    initializeGame,
    playerMove,
    computerMove,
    claimTimeout,
    claimAndCloseGame,
    isGameOver,
    getGameStatus,
    canPlayerMove,
    canClaimTimeout,
    canClaimReward
  } = useTicTacToeGame()

  const [timeRemaining, setTimeRemaining] = useState<number>(0)
  const [gameHistory, setGameHistory] = useState<GameHistoryEntry[]>([])

  // Load game history from localStorage
  useEffect(() => {
    const loadGameHistory = () => {
      if (!connected || !publicKey) return
      
      const stored = localStorage.getItem(`tic-tac-toe-history-${publicKey?.toString()}`)
      if (stored) {
        try {
          const parsedHistory: GameHistoryEntry[] = JSON.parse(stored)
          setGameHistory(parsedHistory)
        } catch (e) {
          console.error('Failed to parse game history:', e)
          setGameHistory([])
        }
      }
    }

    loadGameHistory()
  }, [connected, publicKey])

  // Save game to history when it's completed and claimed
  useEffect(() => {
    if (game && isGameOver(game) && connected && publicKey) {
      const gameKey = `${publicKey.toString()}-${game.createdAt}`
      
      // Check if this game is already in history
      const existingIndex = gameHistory.findIndex((h: GameHistoryEntry) => h.gameKey === gameKey)
      
      if (existingIndex === -1) {
        const newHistoryEntry: GameHistoryEntry = {
          gameKey,
          result: game.result,
          timestamp: game.createdAt,
          endedAt: Date.now(),
          board: [...game.board],
          playerMoves: game.board.map((cell: number, index: number) => cell === 1 ? index : null).filter((pos: number | null) => pos !== null) as number[],
          computerMoves: game.board.map((cell: number, index: number) => cell === 2 ? index : null).filter((pos: number | null) => pos !== null) as number[]
        }

        const updatedHistory = [newHistoryEntry, ...gameHistory].slice(0, 5) // Keep only last 5
        setGameHistory(updatedHistory)
        
        // Save to localStorage
        try {
          localStorage.setItem(`tic-tac-toe-history-${publicKey.toString()}`, JSON.stringify(updatedHistory))
        } catch (e) {
          console.error('Failed to save game history:', e)
        }
      }
    }
  }, [game, connected, publicKey, gameHistory])

  // Calculate time remaining for timeout
  useEffect(() => {
    if (!game || isGameOver(game)) return

    const interval = setInterval(() => {
      const currentTime = Math.floor(Date.now() / 1000)
      const timeSinceLastMove = currentTime - game.lastMoveTimestamp
      const remaining = Math.max(0, 300 - timeSinceLastMove) // 5 minutes = 300 seconds
      setTimeRemaining(remaining)
    }, 1000)

    return () => clearInterval(interval)
  }, [game, isGameOver])

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const formatGameDate = (timestamp: number): string => {
    const date = new Date(timestamp)
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  const getHistoryGameBadge = (result: number) => {
    switch (result) {
      case 1:
        return { 
          badge: <Badge className="bg-green-100 text-green-800 px-2 py-1 text-xs">🏆 Won</Badge>,
          icon: <TrendingUp className="w-4 h-4 text-green-600" />,
          reward: "+0.1 SOL"
        }
      case 2:
        return { 
          badge: <Badge className="bg-red-100 text-red-800 px-2 py-1 text-xs">❌ Lost</Badge>,
          icon: <TrendingDown className="w-4 h-4 text-red-600" />,
          reward: "-0.1 SOL"
        }
      case 3:
        return { 
          badge: <Badge className="bg-yellow-100 text-yellow-800 px-2 py-1 text-xs">🤝 Draw</Badge>,
          icon: <Minus className="w-4 h-4 text-yellow-600" />,
          reward: "-0.005 SOL"
        }
      case 4:
        return { 
          badge: <Badge className="bg-orange-100 text-orange-800 px-2 py-1 text-xs">⏰ Timeout</Badge>,
          icon: <Clock className="w-4 h-4 text-orange-600" />,
          reward: "~0 SOL"
        }
      default:
        return { 
          badge: <Badge variant="outline" className="px-2 py-1 text-xs">Unknown</Badge>,
          icon: <AlertCircle className="w-4 h-4 text-gray-600" />,
          reward: "? SOL"
        }
    }
  }

  const renderMiniBoard = (board: number[]) => {
    return (
      <div className="grid grid-cols-3 gap-0.5 w-12 h-12">
        {board.map((cell: number, index: number) => (
          <div 
            key={index} 
            className="bg-gray-100 border border-gray-200 flex items-center justify-center text-xs"
          >
            {cell === 1 ? '❌' : cell === 2 ? '⭕' : ''}
          </div>
        ))}
      </div>
    )
  }

  const getCellContent = (cellValue: number): string => {
    if (cellValue === 1) return '❌' // Player
    if (cellValue === 2) return '⭕' // Computer
    return ''
  }

  const getCellClass = (cellValue: number, index: number): string => {
    const baseClass = "w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 border-2 border-gray-300 rounded-xl flex items-center justify-center text-xl sm:text-2xl lg:text-3xl font-bold cursor-pointer transition-all duration-200 hover:bg-gray-50 shadow-sm"
    
    if (cellValue !== 0) {
      return `${baseClass} cursor-not-allowed bg-gray-100 border-gray-200`
    }
    
    if (canPlayerMove(game)) {
      return `${baseClass} hover:bg-blue-50 hover:border-blue-300 active:scale-95 hover:shadow-md`
    }
    
    return `${baseClass} cursor-not-allowed opacity-50`
  }

  const handleCellClick = (position: number): void => {
    if (!canPlayerMove(game) || game.board[position] !== 0) return
    playerMove.mutate({ position })
  }

  const getGameStatusBadge = () => {
    if (!game) return null

    const status = getGameStatus(game)
    
    switch (game.result) {
      case 0:
        return <Badge variant="outline" className="bg-blue-100 text-blue-800 px-3 py-1">🎮 {status}</Badge>
      case 1:
        return <Badge variant="outline" className="bg-green-100 text-green-800 px-3 py-1">🏆 Player Won!</Badge>
      case 2:
        return <Badge variant="outline" className="bg-red-100 text-red-800 px-3 py-1">🤖 Computer Won</Badge>
      case 3:
        return <Badge variant="outline" className="bg-yellow-100 text-yellow-800 px-3 py-1">🤝 Draw</Badge>
      case 4:
        return <Badge variant="outline" className="bg-orange-100 text-orange-800 px-3 py-1">⏰ Timeout</Badge>
      default:
        return <Badge variant="outline" className="px-3 py-1">{status}</Badge>
    }
  }

  const getRewardInfo = () => {
    if (!game) return null

    const baseAmount = 0.1 // SOL
    
    switch (game.result) {
      case 1:
        return { amount: baseAmount * 2, description: "Double your bet! 🎉" }
      case 2:
        return { amount: 0, description: "Better luck next time! 🎮" }
      case 3:
        return { amount: baseAmount * 0.95, description: "95% refund (5% house fee)" }
      case 4:
        if (game.turn === 2) {
          return { amount: baseAmount * 0.98, description: "98% refund (computer timeout)" }
        } else {
          return { amount: 0, description: "No refund (player timeout)" }
        }
      default:
        return null
    }
  }

  const getClaimButtonText = (): string => {
    if (!game) return "Claim Reward"
    
    switch (game.result) {
      case 1:
        return "Claim Reward"
      case 2:
        return "Play Again"
      case 3:
        return "Claim Refund"
      case 4:
        return game.turn === 2 ? "Claim Refund" : "Play Again"
      default:
        return "Claim Reward"
    }
  }

  if (!connected) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center shadow-xl">
          <CardHeader className="space-y-4">
            <div className="w-20 h-20 bg-gradient-to-br from-blue-100 to-blue-200 rounded-full flex items-center justify-center mx-auto shadow-lg">
              <Zap className="w-10 h-10 text-blue-600" />
            </div>
            <CardTitle className="text-3xl bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Welcome to Tic Tac Toe
            </CardTitle>
            <CardDescription className="text-lg">
              Connect your Solana wallet to start playing!
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="text-left bg-gradient-to-r from-gray-50 to-blue-50 p-6 rounded-xl border">
                <h3 className="font-semibold mb-3 text-gray-800">How to Play:</h3>
                <ul className="text-sm space-y-2 text-gray-600">
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                    Entry fee: 0.1 SOL per game
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                    Win and get 0.2 SOL back
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-yellow-500 rounded-full"></span>
                    Draw gets 95% refund
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-red-500 rounded-full"></span>
                    5-minute timeout per move
                  </li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4">
      <div className="max-w-full mx-auto space-y-4">
        
        {/* Game Header - Compact */}
        <div className="text-center py-2">
          <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent mb-2">
            Tic Tac Toe
          </h1>
          <p className="text-gray-600">Play against AI • Win SOL rewards</p>
        </div>

        {/* Top Info Row - Only essential unique info */}
        <div className="mb-4">
          {/* This space is now reserved for game-specific alerts if needed */}
        </div>

        {/* Main Game Layout */}
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
          
          {/* Left Sidebar - Game Rules & History */}
          <div className="xl:col-span-1 space-y-4">
            
            {/* How to Play - Compact */}
            <Card className="shadow-lg border-0 bg-gradient-to-br from-white to-purple-50">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <AlertCircle className="w-5 h-5 text-purple-600" />
                  Quick Guide
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="w-4 h-4 bg-blue-500 text-white text-xs rounded-full flex items-center justify-center">1</span>
                    <span className="text-gray-700">Pay 0.1 SOL</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="w-4 h-4 bg-purple-500 text-white text-xs rounded-full flex items-center justify-center">2</span>
                    <span className="text-gray-700">Click to place ❌</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="w-4 h-4 bg-green-500 text-white text-xs rounded-full flex items-center justify-center">3</span>
                    <span className="text-gray-700">Win & claim reward</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Recent Games History - Compact */}
            <Card className="shadow-lg border-0 bg-gradient-to-br from-white to-indigo-50">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <History className="w-5 h-5 text-indigo-600" />
                  Recent Games
                </CardTitle>
              </CardHeader>
              <CardContent>
                {gameHistory.length === 0 ? (
                  <div className="text-center py-4 text-gray-500 text-sm">
                    No games yet
                  </div>
                ) : (
                  <div className="space-y-2">
                    {gameHistory.slice(0, 3).map((historyGame: GameHistoryEntry, index: number) => {
                      const { badge, reward } = getHistoryGameBadge(historyGame.result)
                      return (
                        <div key={historyGame.gameKey} className="flex items-center justify-between p-2 bg-white rounded-lg border border-gray-100">
                          <div className="flex items-center gap-2">
                            <div className="flex-shrink-0">
                              {renderMiniBoard(historyGame.board)}
                            </div>
                            <div className="flex flex-col">
                              {badge}
                              <span className="text-xs text-gray-500">{reward}</span>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
          
          {/* Game Board - Center - Takes 2 columns */}
          <div className="xl:col-span-2">
            <Card className="h-fit shadow-xl border-0 bg-gradient-to-br from-white to-gray-50">
              <CardHeader className="text-center pb-4">
                {/* Timeout Warning - Above game status */}
                {game && !isGameOver(game) && timeRemaining < 120 && (
                  <div className="mb-4">
                    <Card className="border-red-200 bg-gradient-to-r from-red-50 to-orange-50 shadow-lg">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-center gap-3">
                          <AlertTriangle className="w-6 h-6 text-red-600" />
                          <div className="text-center">
                            <p className="text-red-600 font-semibold">⚠️ {formatTime(timeRemaining)} remaining</p>
                            <div className="w-48 bg-red-200 rounded-full h-2 mt-2 mx-auto">
                              <div 
                                className="bg-gradient-to-r from-red-500 to-orange-500 h-2 rounded-full transition-all duration-1000" 
                                style={{width: `${(timeRemaining / 300) * 100}%`}}
                              ></div>
                            </div>
                            <p className="text-xs text-red-600 mt-1">Make your move quickly!</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    {getGameStatusBadge()}
                  </div>
                  {game && !isGameOver(game) && (
                    <div className="flex items-center gap-2 bg-blue-50 px-3 py-2 rounded-full">
                      <Timer className="w-4 h-4 text-blue-600" />
                      <span className="text-sm font-medium text-blue-600">{formatTime(timeRemaining)}</span>
                    </div>
                  )}
                </div>
                
                {game && !isGameOver(game) && (
                  <div className="text-center">
                    <p className="text-xl font-semibold text-gray-700 bg-gradient-to-r from-blue-100 to-purple-100 py-3 px-6 rounded-xl">
                      {game.turn === 1 ? "Your turn ❌" : "Computer's turn ⭕"}
                    </p>
                  </div>
                )}
              </CardHeader>
              
              <CardContent className="space-y-6 px-4 sm:px-6">
                {!game ? (
                  <div className="text-center py-8">
                    <div className="w-20 h-20 bg-gradient-to-br from-blue-100 to-purple-100 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
                      <Play className="w-10 h-10 text-blue-600" />
                    </div>
                    <h3 className="text-2xl font-semibold mb-3">Ready to Play?</h3>
                    <p className="text-gray-600 mb-6 text-lg">Start a new game for 0.1 SOL</p>
                    <Button 
                      onClick={() => initializeGame.mutate()}
                      disabled={initializeGame.isPending || !vault}
                      size="lg"
                      className="px-8 py-3 text-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 shadow-lg hover:shadow-xl transition-all duration-200"
                    >
                      {initializeGame.isPending ? (
                        <>
                          <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                          Starting Game...
                        </>
                      ) : (
                        <>
                          <Coins className="w-5 h-5 mr-2" />
                          Start New Game (0.1 SOL)
                        </>
                      )}
                    </Button>
                    {!vault && (
                      <p className="text-sm text-red-600 mt-4 bg-red-50 p-3 rounded-lg">
                        ⚠️ Game vault not initialized. Please contact admin.
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Game Board Grid */}
                    <div className="flex justify-center">
                      <div className="grid grid-cols-3 gap-3 p-6 bg-gradient-to-br from-white to-blue-50 rounded-2xl shadow-inner border-2 border-blue-100">
                        {game.board.map((cell: number, index: number) => (
                          <button
                            key={index}
                            onClick={() => handleCellClick(index)}
                            className={getCellClass(cell, index)}
                            disabled={!canPlayerMove(game) || cell !== 0}
                          >
                            {getCellContent(cell)}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Game Actions */}
                    <div className="flex flex-wrap gap-4 justify-center">
                      {canClaimTimeout(game) && (
                        <Button
                          onClick={() => claimTimeout.mutate()}
                          disabled={claimTimeout.isPending}
                          variant="outline"
                          className="flex items-center gap-2 px-6 py-3 shadow-lg hover:shadow-xl transition-all duration-200"
                        >
                          {claimTimeout.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Clock className="w-4 h-4" />
                          )}
                          Claim Timeout
                        </Button>
                      )}

                      {canClaimReward(game) && (
                        <Button
                          onClick={() => {
                            console.log('Current game state:', game)
                            console.log('Game result:', game.result)
                            console.log('Game turn:', game.turn)
                            console.log('Game player:', game.player.toString())
                            console.log('Connected wallet:', publicKey?.toString())
                            claimAndCloseGame.mutate()
                          }}
                          disabled={claimAndCloseGame.isPending}
                          className={`flex items-center gap-2 px-6 py-3 shadow-lg hover:shadow-xl transition-all duration-200 ${
                            game.result === 2 
                              ? 'bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800' 
                              : 'bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800'
                          }`}
                        >
                          {claimAndCloseGame.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : game.result === 2 ? (
                            <Play className="w-4 h-4" />
                          ) : (
                            <Trophy className="w-4 h-4" />
                          )}
                          {getClaimButtonText()}
                        </Button>
                      )}

                      {game.turn === 2 && game.result === 0 && !canClaimTimeout(game) && (
                        <Button
                          onClick={() => computerMove.mutate()}
                          disabled={computerMove.isPending}
                          variant="outline"
                          className="flex items-center gap-2 px-6 py-3 shadow-lg hover:shadow-xl transition-all duration-200"
                        >
                          {computerMove.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <RefreshCw className="w-4 h-4" />
                          )}
                          Trigger Computer Move
                        </Button>
                      )}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Sidebar - Game Stats & Detailed Info */}
          <div className="xl:col-span-1 space-y-4">
            
            {/* Current Game Details - Only show when game is over */}
            {game && isGameOver(game) && (
              <Card className="shadow-lg border-0 bg-gradient-to-br from-white to-green-50">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Trophy className="w-5 h-5 text-green-600" />
                    Game Result
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center p-2 bg-blue-50 rounded-lg">
                      <span className="text-gray-600 text-sm">Final Status:</span>
                      <span className="font-medium text-sm">{getGameStatus(game)}</span>
                    </div>
                    {getRewardInfo() && (
                      <div className="flex justify-between items-center p-2 bg-green-50 rounded-lg">
                        <span className="text-gray-600 text-sm">
                          {game.result === 2 ? 'Result:' : 'Reward:'}
                        </span>
                        <span className={`font-medium text-sm ${
                          game.result === 2 ? 'text-gray-600' : 'text-green-600'
                        }`}>
                          {game.result === 2 
                            ? 'Lost' 
                            : `${getRewardInfo()!.amount} SOL`}
                        </span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Detailed Player Statistics */}
            {gameHistory.length > 0 && (
              <Card className="shadow-lg border-0 bg-gradient-to-br from-white to-purple-50">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Award className="w-5 h-5 text-purple-600" />
                    Detailed Stats
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {(() => {
                      const wins = gameHistory.filter((g: GameHistoryEntry) => g.result === 1).length
                      const losses = gameHistory.filter((g: GameHistoryEntry) => g.result === 2).length
                      const draws = gameHistory.filter((g: GameHistoryEntry) => g.result === 3).length
                      const timeouts = gameHistory.filter((g: GameHistoryEntry) => g.result === 4).length
                      const total = gameHistory.length
                      const winRate = total > 0 ? ((wins / total) * 100).toFixed(1) : '0.0'
                      
                      return (
                        <>
                          <div className="flex justify-between items-center p-2 bg-green-50 rounded-lg">
                            <span className="text-gray-600 text-sm flex items-center gap-1">
                              <TrendingUp className="w-3 h-3 text-green-600" />
                              Wins:
                            </span>
                            <span className="font-semibold text-green-600">{wins}</span>
                          </div>
                          <div className="flex justify-between items-center p-2 bg-red-50 rounded-lg">
                            <span className="text-gray-600 text-sm flex items-center gap-1">
                              <TrendingDown className="w-3 h-3 text-red-600" />
                              Losses:
                            </span>
                            <span className="font-semibold text-red-600">{losses}</span>
                          </div>
                          <div className="flex justify-between items-center p-2 bg-yellow-50 rounded-lg">
                            <span className="text-gray-600 text-sm flex items-center gap-1">
                              <Minus className="w-3 h-3 text-yellow-600" />
                              Draws:
                            </span>
                            <span className="font-semibold text-yellow-600">{draws}</span>
                          </div>
                          {timeouts > 0 && (
                            <div className="flex justify-between items-center p-2 bg-orange-50 rounded-lg">
                              <span className="text-gray-600 text-sm flex items-center gap-1">
                                <Clock className="w-3 h-3 text-orange-600" />
                                Timeouts:
                              </span>
                              <span className="font-semibold text-orange-600">{timeouts}</span>
                            </div>
                          )}
                          <Separator className="my-2" />
                          <div className="flex justify-between items-center p-2 bg-purple-50 rounded-lg">
                            <span className="text-gray-600 text-sm font-medium">Win Rate:</span>
                            <span className="font-bold text-purple-600">{winRate}%</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div 
                              className="bg-gradient-to-r from-green-500 to-purple-500 h-2 rounded-full transition-all duration-500" 
                              style={{width: `${winRate}%`}}
                            ></div>
                          </div>
                        </>
                      )
                    })()}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Game Rewards Info - Detailed */}
            <Card className="shadow-lg border-0 bg-gradient-to-br from-white to-blue-50">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Coins className="w-5 h-5 text-blue-600" />
                  Rewards
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between items-center p-2 bg-blue-50 rounded-lg">
                  <span className="text-gray-600 text-sm">Entry Fee:</span>
                  <span className="font-semibold text-blue-600">0.1 SOL</span>
                </div>
                <div className="flex justify-between items-center p-2 bg-green-50 rounded-lg">
                  <span className="text-gray-600 text-sm">Win Reward:</span>
                  <span className="font-semibold text-green-600">0.2 SOL</span>
                </div>
                <div className="flex justify-between items-center p-2 bg-yellow-50 rounded-lg">
                  <span className="text-gray-600 text-sm">Draw Refund:</span>
                  <span className="font-semibold text-yellow-600">0.095 SOL</span>
                </div>
                <div className="flex justify-between items-center p-2 bg-red-50 rounded-lg">
                  <span className="text-gray-600 text-sm">Move Timeout:</span>
                  <span className="font-semibold text-red-600">5 minutes</span>
                </div>
              </CardContent>
            </Card>

          </div>
        </div>

        {/* Error Display */}
        {error && (
          <Card className="border-red-200 bg-gradient-to-r from-red-50 to-orange-50 shadow-lg">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3 text-red-800">
                <AlertCircle className="w-5 h-5" />
                <span className="font-medium">Error:</span>
                <span>{error.message}</span>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

export default TicTacToeMainUI