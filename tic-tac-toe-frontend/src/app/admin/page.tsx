'use client'

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { AlertCircle, Wallet, ArrowUpCircle, ArrowDownCircle, CheckCircle, Loader2, Shield, ShieldX, TrendingUp, TrendingDown } from 'lucide-react';
import { useTicTacToeVault } from '@/components/tic-tac-toe/data-access';
import { useWallet } from '@solana/wallet-adapter-react';

const AdminPage = () => {
  const { vault, isLoading, error, initializeVault, deposit, withdraw } = useTicTacToeVault();
  const { publicKey, connected } = useWallet();
  
  const [amount, setAmount] = useState('');
  const [operation, setOperation] = useState('deposit'); // 'deposit' or 'withdraw'

  const handleTransaction = async () => {
    try {
      const transactionAmount = parseFloat(amount);
      if (transactionAmount > 0) {
        if (operation === 'deposit') {
          await deposit.mutateAsync({ amount: transactionAmount });
        } else {
          if (vault && transactionAmount <= vault.totalAmount) {
            await withdraw.mutateAsync({ amount: transactionAmount });
          }
        }
        setAmount('');
      }
    } catch (error) {
      console.error(`${operation} failed:`, error);
    }
  };

  const formatSOL = (lamports: number) => {
    return (lamports / 1_000_000_000).toFixed(4);
  };

  const isOwner = vault && publicKey && vault.owner?.toString() === publicKey.toString();
  const isTransactionPending = deposit.isPending || withdraw.isPending;

  if (!connected) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md shadow-xl border-0 bg-white">
          <CardHeader className="text-center pb-2">
            <div className="w-20 h-20 bg-gradient-to-br from-amber-400 to-amber-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
              <AlertCircle className="w-10 h-10 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold text-gray-900">Wallet Required</CardTitle>
            <CardDescription className="text-gray-600 text-base">
              Connect your wallet to access the admin dashboard
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (vault && !isOwner) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-lg shadow-xl border-0 bg-white">
          <CardHeader className="text-center pb-2">
            <div className="w-24 h-24 bg-gradient-to-br from-red-500 to-red-700 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
              <ShieldX className="w-12 h-12 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold text-red-800 mb-2">Access Restricted</CardTitle>
            <CardDescription className="text-red-600 text-base leading-relaxed">
              This administrative dashboard is exclusively available to the vault owner. 
              Your current wallet does not have the required permissions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 space-y-4">
              <div className="space-y-3">
                <div>
                  <Label className="text-sm font-semibold text-red-800">Your Wallet Address</Label>
                  <div className="font-mono text-sm text-red-700 bg-red-100 p-2 rounded-lg mt-1 break-all">
                    {publicKey?.toString()}
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-semibold text-red-800">Authorized Owner</Label>
                  <div className="font-mono text-sm text-red-700 bg-red-100 p-2 rounded-lg mt-1 break-all">
                    {vault.owner?.toString()}
                  </div>
                </div>
              </div>
            </div>
            <div className="text-center">
              <Badge variant="destructive" className="text-sm px-4 py-2">
                <ShieldX className="w-4 h-4 mr-2" />
                Unauthorized Access Denied
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Enhanced Header */}
        <div className="text-center space-y-6">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-16 h-16 bg-gradient-to-br from-blue-600 to-purple-700 rounded-2xl flex items-center justify-center shadow-lg">
              <Shield className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-1">Admin Dashboard</h1>
              <p className="text-gray-600 text-lg">Tic Tac Toe Game Vault Management</p>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Badge variant="outline" className="text-sm px-4 py-2 border-2">
              <Wallet className="w-4 h-4 mr-2" />
              {publicKey?.toString().slice(0, 8)}...{publicKey?.toString().slice(-8)}
            </Badge>
            {isOwner && (
              <Badge className="text-sm px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 border-0 shadow-md">
                <Shield className="w-4 h-4 mr-2" />
                Vault Owner
              </Badge>
            )}
          </div>
        </div>

        {/* Enhanced Vault Status */}
        <Card className="shadow-xl border-0 bg-white overflow-hidden">
          <CardHeader className="bg-gradient-to-r from-slate-50 to-gray-100 border-b">
            <CardTitle className="flex items-center gap-3 text-xl">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-700 rounded-lg flex items-center justify-center">
                <Wallet className="w-5 h-5 text-white" />
              </div>
              Vault Overview
            </CardTitle>
          </CardHeader>
          <CardContent className="p-8">
            {vault ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <Label className="text-sm font-semibold text-gray-600 uppercase tracking-wide">Total Balance</Label>
                    <div className="flex items-center gap-3">
                      <div className="text-4xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                        {formatSOL(vault.totalAmount)}
                      </div>
                      <Badge variant="outline" className="text-sm bg-green-50 text-green-700 border-green-300">
                        SOL
                      </Badge>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <Label className="text-sm font-semibold text-gray-600 uppercase tracking-wide">Vault Status</Label>
                    <Badge className="text-sm px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-600 border-0 shadow-md">
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Active & Initialized
                    </Badge>
                  </div>
                </div>
                <Separator className="my-6" />
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-2">
                    <Label className="font-semibold text-gray-600">Vault Owner</Label>
                    <div className="font-mono text-gray-800 bg-gray-50 p-3 rounded-lg border">
                      {vault.owner?.toString()}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-gray-600">Vault Authority</Label>
                    <div className="font-mono text-gray-800 bg-gray-50 p-3 rounded-lg border">
                      {vault.authority?.toString()}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="w-20 h-20 bg-gradient-to-br from-gray-300 to-gray-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
                  <AlertCircle className="w-10 h-10 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-gray-800 mb-3">Vault Not Initialized</h3>
                <p className="text-gray-600 mb-6">Initialize the vault to start managing game funds</p>
                <Button 
                  onClick={async () => {
                    try {
                      await initializeVault.mutateAsync();
                    } catch (error) {
                      console.error('Initialize vault failed:', error);
                    }
                  }}
                  disabled={initializeVault.isPending}
                  className="bg-gradient-to-r from-blue-600 to-purple-700 hover:from-blue-700 hover:to-purple-800 shadow-lg px-8 py-3 text-base"
                  size="lg"
                >
                  {initializeVault.isPending ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Initializing Vault...
                    </>
                  ) : (
                    'Initialize Vault'
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Unified Transaction Panel */}
        {vault && isOwner && (
          <Card className="shadow-xl border-0 bg-white overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-slate-50 to-gray-100 border-b">
              <CardTitle className="flex items-center gap-3 text-xl">
                <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-purple-700 rounded-lg flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-white" />
                </div>
                Vault Operations
              </CardTitle>
              <CardDescription className="text-base">
                Manage your vault funds with secure deposit and withdrawal operations
              </CardDescription>
            </CardHeader>
            <CardContent className="p-8">
              <div className="space-y-8">
                {/* Operation Toggle */}
                <div className="flex justify-center">
                  <div className="bg-gray-100 p-1 rounded-xl flex gap-1">
                    <Button
                      variant={operation === 'deposit' ? 'default' : 'ghost'}
                      onClick={() => setOperation('deposit')}
                      className={`px-6 py-3 rounded-lg transition-all duration-200 ${
                        operation === 'deposit' 
                          ? 'bg-gradient-to-r from-green-500 to-emerald-600 text-white shadow-lg' 
                          : 'text-gray-600 hover:text-gray-800'
                      }`}
                    >
                      <ArrowUpCircle className="w-4 h-4 mr-2" />
                      Deposit
                    </Button>
                    <Button
                      variant={operation === 'withdraw' ? 'default' : 'ghost'}
                      onClick={() => setOperation('withdraw')}
                      className={`px-6 py-3 rounded-lg transition-all duration-200 ${
                        operation === 'withdraw' 
                          ? 'bg-gradient-to-r from-red-500 to-red-600 text-white shadow-lg' 
                          : 'text-gray-600 hover:text-gray-800'
                      }`}
                    >
                      <ArrowDownCircle className="w-4 h-4 mr-2" />
                      Withdraw
                    </Button>
                  </div>
                </div>

                {/* Unified Input Field */}
                <div className="max-w-md mx-auto space-y-6">
                  <div className="space-y-3">
                    <Label htmlFor="amount" className="text-base font-semibold text-gray-700">
                      {operation === 'deposit' ? 'Deposit Amount' : 'Withdraw Amount'} (SOL)
                    </Label>
                    <div className="relative">
                      <Input
                        id="amount"
                        type="number"
                        step="0.01"
                        min="0"
                        max={operation === 'withdraw' ? formatSOL(vault.totalAmount) : undefined}
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder={`Enter SOL amount to ${operation}`}
                        className="text-lg p-4 pr-16 border-2 focus:border-blue-500 rounded-xl"
                      />
                      <div className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-500 font-semibold">
                        SOL
                      </div>
                    </div>
                    {operation === 'withdraw' && (
                      <p className="text-sm text-gray-500 flex items-center gap-2">
                        <TrendingDown className="w-4 h-4" />
                        Available: {formatSOL(vault.totalAmount)} SOL
                      </p>
                    )}
                  </div>

                  {/* Action Button */}
                  <Button 
                    onClick={handleTransaction}
                    disabled={
                      !amount || 
                      parseFloat(amount) <= 0 || 
                      (operation === 'withdraw' && parseFloat(amount) > vault.totalAmount) ||
                      isTransactionPending
                    }
                    className={`w-full py-4 text-base font-semibold shadow-lg transition-all duration-200 ${
                      operation === 'deposit' 
                        ? 'bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700' 
                        : 'bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700'
                    }`}
                    size="lg"
                  >
                    {isTransactionPending ? (
                      <>
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        Processing {operation}...
                      </>
                    ) : (
                      <>
                        {operation === 'deposit' ? (
                          <ArrowUpCircle className="w-5 h-5 mr-2" />
                        ) : (
                          <ArrowDownCircle className="w-5 h-5 mr-2" />
                        )}
                        {operation === 'deposit' ? 'Deposit to Vault' : 'Withdraw from Vault'}
                      </>
                    )}
                  </Button>
                </div>

                {/* Operation Info */}
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-6 max-w-md mx-auto">
                  <div className="text-center space-y-2">
                    <div className="text-sm font-semibold text-gray-600 uppercase tracking-wide">
                      {operation === 'deposit' ? 'Adding Funds' : 'Removing Funds'}
                    </div>
                    <p className="text-gray-700 text-sm leading-relaxed">
                      {operation === 'deposit' 
                        ? 'Deposit SOL to increase the vault balance for player rewards and game operations.'
                        : 'Withdraw SOL from the vault. Only the owner can perform withdrawal operations.'
                      }
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Error Display */}
        {error && (
          <Card className="border-red-200 bg-red-50 shadow-xl">
            <CardContent className="p-6">
              <div className="flex items-center gap-3 text-red-800">
                <div className="w-8 h-8 bg-red-200 rounded-full flex items-center justify-center flex-shrink-0">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-semibold">Transaction Error</div>
                  <div className="text-sm text-red-700">{error.message}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default AdminPage;