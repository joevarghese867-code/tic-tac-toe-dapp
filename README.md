# Solana Tic Tac Toe DApp 🎮

A full-stack decentralized Tic Tac Toe game built on Solana where players can compete against an AI opponent and win SOL rewards. This monorepo contains both the Solana smart contract (Rust/Anchor) and the web frontend (Next.js/React).

## 🌐 Live Demo

**🚀 [Play Now - Live Website](https://tic-tac-toe-dapp-your-deployment.vercel.app)**

![Game Demo](./public/screenshots/demo-screenshot.png) |

![Admin Panel](./public/screenshots/admin-dashboard.png)


## 🚀 Features

- **Blockchain-based Gaming**: Fully on-chain game logic with transparent results
- **SOL Rewards**: Win 0.2 SOL by beating the AI (0.1 SOL entry fee)
- **Fair Refund System**: Get 95% refund on draws, timeout protection
- **Real-time UI**: React-based interface with live game updates
- **Admin Dashboard**: Vault management for game operators
- **Game History**: Track your wins, losses, and statistics

## 🎯 How to Play

1. **Connect Wallet**: Connect your Solana wallet (Phantom, Solflare, etc.)
2. **Start Game**: Pay 0.1 SOL entry fee to initialize a new game
3. **Make Moves**: Click on the board to place your ❌
4. **AI Response**: Computer automatically plays ⭕ after your move
5. **Claim Rewards**: Win and get 0.2 SOL back, or claim refunds for draws

## 💰 Reward Structure

| Outcome | Player Reward | Description |
|---------|---------------|-------------|
| **Win** | 0.2 SOL | Double your money! 🏆 |
| **Loss** | 0 SOL | Better luck next time 🎮 |
| **Draw** | 0.095 SOL | 95% refund (5% house fee) 🤝 |
| **Timeout** | 0.098 SOL | 98% refund if computer times out ⏰ |

## 🛠️ Technical Stack

### Backend (Smart Contract)
- **Solana**: Blockchain platform
- **Anchor Framework**: Solana development framework
- **Rust**: Smart contract programming language

### Frontend (Web App)
- **Next.js 13+**: React framework with App Router
- **TypeScript**: Type-safe development
- **Tailwind CSS**: Utility-first CSS framework
- **Solana Wallet Adapter**: Wallet integration
- **TanStack Query**: Data fetching and caching
- **shadcn/ui**: Modern UI components


## 📦 Installation & Setup

### Prerequisites

- Node.js 18+
- Rust and Cargo
- Solana CLI
- Anchor CLI
- Git

### 1. Clone Repository

```bash
git clone https://github.com/joevarghese867-code/tic-tac-toe-dapp.git
cd tic-tac-toe-dapp
```

### 2. Backend Setup (Smart Contract)

```bash
cd tic-tac-toe-backend

# Install Anchor CLI (if not installed)
cargo install --git https://github.com/coral-xyz/anchor anchor-cli --locked

# Build the smart contract
anchor build

# Run tests
anchor test
```

### 3. Deploy Smart Contract

```bash
# Configure Solana CLI for devnet
solana config set --url devnet

# Create a keypair (if you don't have one)
solana-keygen new

# Get some devnet SOL
solana airdrop 2

# Deploy the program
anchor deploy --provider.cluster devnet
```

### 4. Frontend Setup

```bash
cd ../tic-tac-toe-frontend

# Install dependencies
npm install
# or
yarn install

# Create environment file
cp .env.example .env.local
```

### 5. Configure Environment

Update `tic-tac-toe-frontend/.env.local`:

```env
NEXT_PUBLIC_SOLANA_NETWORK=devnet
NEXT_PUBLIC_PROGRAM_ID=your_deployed_program_id_here
```

### 6. Run Frontend

```bash
npm run dev
# or
yarn dev
```

Open [http://localhost:3000](http://localhost:3000) to view the game.

## 🎮 Game Rules

1. **Turn-based Play**: Player goes first (❌), then computer (⭕)
2. **Win Conditions**: Get 3 in a row (horizontal, vertical, diagonal)
3. **Timeout**: 5 minutes per move, automatic forfeit if exceeded
4. **Fair Play**: All game logic runs on-chain for transparency

## 🔧 Smart Contract Functions

### Player Functions
- `initialize_game()` - Start new game (costs 0.1 SOL)
- `player_move(position)` - Make a move (0-8 position)
- `claim_timeout()` - Claim win if opponent times out
- `claim_and_close_game_state()` - Claim rewards and close game

### Admin Functions
- `initialize_vault()` - Setup game vault
- `deposit(amount)` - Add SOL to vault
- `withdraw(amount)` - Remove SOL from vault

## 🌐 Deployment

### Smart Contract Deployment

```bash
cd tic-tac-toe-backend

# Build and deploy to devnet
anchor build
anchor deploy --provider.cluster devnet

# For mainnet (when ready)
anchor deploy --provider.cluster mainnet-beta
```

### Frontend Deployment

```bash
cd tic-tac-toe-frontend

# Build the app
npm run build

# Deploy to Vercel
npx vercel --prod

# Or deploy to Netlify
npm run build && npx netlify deploy --prod --dir=.next
```

## 🐛 Known Issues & Solutions

### Devnet Transaction Errors
- **Issue**: "Transaction already processed" errors in devnet
- **Solution**: Implemented retry logic and proper error handling
- **Status**: Transactions complete successfully despite error messages

### Wallet Connection
- **Issue**: Occasional wallet disconnection
- **Solution**: Auto-reconnection logic and proper error boundaries

## 🧪 Testing

### Smart Contract Tests

```bash
cd tic-tac-toe-backend
anchor test
```

### Frontend Tests

```bash
cd tic-tac-toe-frontend
npm run test
```

## 🤝 Contributing

We welcome contributions! Here's how to get started:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Test your changes
5. Commit changes (`git commit -m 'Add amazing feature'`)
6. Push to branch (`git push origin feature/amazing-feature`)
7. Open a Pull Request

### Development Guidelines

- Follow TypeScript best practices
- Write tests for new features
- Update documentation
- Follow Rust conventions for smart contracts

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- **Issues**: [GitHub Issues](https://github.com/joevarghese867-code/tic-tac-toe-dapp/issues)
- **Discussions**: [GitHub Discussions](https://github.com/joevarghese867-code/tic-tac-toe-dapp/discussions)
- **Email**: [joevarghese867.code@gmail.com](mailto:joevarghese867@gmail.com)


**⚠️ Disclaimer**: This is educational software. Play responsibly and only with funds you can afford to lose. Always verify smart contract code before interacting with it.

**🌟 Star this repo** if you found it helpful!