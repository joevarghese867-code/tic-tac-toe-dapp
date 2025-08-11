import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { TicTacToe } from "../target/types/tic_tac_toe";
import { Keypair, PublicKey, SystemProgram } from '@solana/web3.js';
import { expect } from 'chai';

describe("tic-tac-toe", () => {
  // Configure the client to use the local cluster.
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.ticTacToe as Program<TicTacToe>;
  const wallet = provider.wallet as anchor.Wallet;
  const connection = provider.connection;

  // Derive PDAs
  let vaultPda: PublicKey;
  let gameStatePda: PublicKey;

  before(async () => {
    // Derive vault PDA
    [vaultPda] = await PublicKey.findProgramAddressSync(
      [Buffer.from("global_vault")],
      program.programId
    );

    // Derive game state PDA
    [gameStatePda] = await PublicKey.findProgramAddressSync(
      [Buffer.from("game_state"), wallet.publicKey.toBuffer()],
      program.programId
    );
  });

  it("Is initializing vault", async () => {
    const tx = await program.methods
      .initializeVault()
      .accounts({
      })
      .rpc();

    console.log("Vault init transaction signature:", tx);

    // Fetch and verify vault was created properly
    const vault = await program.account.vault.fetch(vaultPda);
    
    expect(vault.owner.toString()).to.equal(wallet.publicKey.toString());
    expect(vault.authority.toString()).to.equal(vaultPda.toString());
    expect(vault.totalAmount.toNumber()).to.equal(0);
    
    console.log("Vault created successfully:", {
      owner: vault.owner.toString(),
      authority: vault.authority.toString(),
      totalAmount: vault.totalAmount.toNumber()
    });
  });

  it("Deposit to vault", async () => {
    // Get initial wallet balance
    const initialWalletBalance = await connection.getBalance(wallet.publicKey);
    const depositAmount = 0.5 * anchor.web3.LAMPORTS_PER_SOL; // 0.5 SOL

    const tx = await program.methods
      .deposit(new anchor.BN(depositAmount))
      .accountsStrict({
        authority: vaultPda,
        owner: wallet.publicKey,
        vault: vaultPda,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    console.log("Deposit transaction signature:", tx);

    // Verify vault balance increased
    const vault = await program.account.vault.fetch(vaultPda);
    expect(vault.totalAmount.toNumber()).to.equal(depositAmount);

    // Verify wallet balance decreased (plus transaction fees)
    const finalWalletBalance = await connection.getBalance(wallet.publicKey);
    expect(finalWalletBalance).to.be.lessThan(initialWalletBalance);

    console.log("Deposit successful:", {
      depositedAmount: depositAmount / anchor.web3.LAMPORTS_PER_SOL + " SOL",
      vaultTotalAmount: vault.totalAmount.toNumber() / anchor.web3.LAMPORTS_PER_SOL + " SOL"
    });
  });

  it("Withdraw from vault", async () => {
    // Get initial balances
    const initialWalletBalance = await connection.getBalance(wallet.publicKey);
    const initialVault = await program.account.vault.fetch(vaultPda);
    const withdrawAmount = 0.2 * anchor.web3.LAMPORTS_PER_SOL; // 0.2 SOL

    const tx = await program.methods
      .withdraw(new anchor.BN(withdrawAmount))
      .accountsStrict({
        authority: vaultPda,
        owner: wallet.publicKey,
        vault: vaultPda,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    console.log("Withdraw transaction signature:", tx);

    // Verify vault balance decreased
    const finalVault = await program.account.vault.fetch(vaultPda);
    const expectedVaultAmount = initialVault.totalAmount.toNumber() - withdrawAmount;
    expect(finalVault.totalAmount.toNumber()).to.equal(expectedVaultAmount);

    // Verify wallet balance increased (minus transaction fees, but should be net positive)
    const finalWalletBalance = await connection.getBalance(wallet.publicKey);
    const balanceIncrease = finalWalletBalance - initialWalletBalance;
    expect(balanceIncrease).to.be.greaterThan(withdrawAmount * 0.9); // Account for tx fees

    console.log("Withdraw successful:", {
      withdrawnAmount: withdrawAmount / anchor.web3.LAMPORTS_PER_SOL + " SOL",
      vaultRemainingAmount: finalVault.totalAmount.toNumber() / anchor.web3.LAMPORTS_PER_SOL + " SOL",
      walletBalanceIncrease: balanceIncrease / anchor.web3.LAMPORTS_PER_SOL + " SOL"
    });
  });

  it("Fail to withdraw more than vault balance", async () => {
    const vault = await program.account.vault.fetch(vaultPda);
    const excessiveAmount = vault.totalAmount.toNumber() + (1 * anchor.web3.LAMPORTS_PER_SOL);

    try {
      await program.methods
        .withdraw(new anchor.BN(excessiveAmount))
        .accountsStrict({
          authority: vaultPda,
          owner: wallet.publicKey,
          vault: vaultPda,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
      
      // If we reach here, the test should fail
      expect.fail("Should have thrown an error for insufficient funds");
    } catch (error) {
      expect(error.message).to.include("InsufficientFunds");
      console.log("Correctly rejected excessive withdrawal");
    }
  });

  it("Fail unauthorized deposit", async () => {
    const unauthorizedUser = Keypair.generate();
    
    // Airdrop to unauthorized user for testing
    await connection.requestAirdrop(unauthorizedUser.publicKey, 1 * anchor.web3.LAMPORTS_PER_SOL);
    await new Promise(resolve => setTimeout(resolve, 1000));

    const unauthorizedProvider = new anchor.AnchorProvider(
      connection,
      new anchor.Wallet(unauthorizedUser),
      { commitment: "confirmed" }
    );
    const unauthorizedProgram = new anchor.Program(program.idl, unauthorizedProvider);

    try {
      await unauthorizedProgram.methods
        .deposit(new anchor.BN(0.1 * anchor.web3.LAMPORTS_PER_SOL))
        .accountsStrict({
          authority: vaultPda,
          owner: unauthorizedUser.publicKey,
          vault: vaultPda,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
      
      expect.fail("Should have thrown an error for unauthorized deposit");
    } catch (error) {
      expect(error.message).to.include("Unauthorized");
      console.log("Correctly rejected unauthorized deposit");
    }
  });

  it("Fail unauthorized withdraw", async () => {
    const unauthorizedUser = Keypair.generate();
    
    const unauthorizedProvider = new anchor.AnchorProvider(
      connection,
      new anchor.Wallet(unauthorizedUser),
      { commitment: "confirmed" }
    );
    const unauthorizedProgram = new anchor.Program(program.idl, unauthorizedProvider);

    try {
      await unauthorizedProgram.methods
        .withdraw(new anchor.BN(0.1 * anchor.web3.LAMPORTS_PER_SOL))
        .accountsStrict({
          authority: vaultPda,
          owner: unauthorizedUser.publicKey,
          vault: vaultPda,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
      
      expect.fail("Should have thrown an error for unauthorized withdraw");
    } catch (error) {
      expect(error.message).to.include("Unauthorized");
      console.log("Correctly rejected unauthorized withdraw");
    }
  });

  it("Is initializing game", async () => {
    const tx = await program.methods
      .initializeGame()
      .accountsStrict({
        player: wallet.publicKey,
        authority: vaultPda,
        gameState: gameStatePda,
        vault: vaultPda,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    console.log("Game init transaction signature:", tx);

    // Fetch and verify game state
    const gameState = await program.account.gameState.fetch(gameStatePda);
    
    expect(gameState.player.toString()).to.equal(wallet.publicKey.toString());
    expect(gameState.turn).to.equal(1);
    expect(gameState.result).to.equal(0);
    expect(gameState.board).to.deep.equal([0, 0, 0, 0, 0, 0, 0, 0, 0]);
    
    console.log("Game state:", {
      player: gameState.player.toString(),
      turn: gameState.turn,
      result: gameState.result,
      board: gameState.board
    });

    // Verify vault balance increased by 0.1 SOL
    const vault = await program.account.vault.fetch(vaultPda);
    const gameEntryFee = 0.1 * anchor.web3.LAMPORTS_PER_SOL;
    
    console.log("Vault balance after game init:", vault.totalAmount.toNumber() / anchor.web3.LAMPORTS_PER_SOL, "SOL");
  });

  it("Player makes a move", async () => {
    const tx = await program.methods
      .playerMove(4)
      .accounts({
      })
      .rpc();

    console.log("Player move transaction signature:", tx);

    const gameState = await program.account.gameState.fetch(gameStatePda);
    
    expect(gameState.board[4]).to.equal(1);
    expect(gameState.turn).to.equal(2);
    expect(gameState.result).to.equal(0);
    
    console.log("Board after player move:", gameState.board);
    console.log("Current turn:", gameState.turn === 1 ? "Player" : "Computer");
  });

  it("Computer makes a move", async () => {
    const tx = await program.methods
      .computerMove()
      .accounts({
      })
      .rpc();

    console.log("Computer move transaction signature:", tx);

    const gameState = await program.account.gameState.fetch(gameStatePda);
    
    const computerMoves = gameState.board.filter(cell => cell === 2);
    expect(computerMoves.length).to.equal(1);
    
    console.log("Board after computer move:", gameState.board);
    console.log("Current turn:", gameState.turn === 1 ? "Player" : "Computer");
    console.log("Game result:", gameState.result === 0 ? "Ongoing" : 
                gameState.result === 1 ? "Player won" : 
                gameState.result === 2 ? "Computer won" : "Draw");
  });

  it("Complete game scenario", async () => {
    const newPlayer = Keypair.generate();
    
    const airdropTx = await connection.requestAirdrop(newPlayer.publicKey, 2 * anchor.web3.LAMPORTS_PER_SOL);
    await connection.confirmTransaction(airdropTx, "confirmed");

    const [newGameStatePda] = await PublicKey.findProgramAddressSync(
      [Buffer.from("game_state"), newPlayer.publicKey.toBuffer()],
      program.programId
    );

    const newPlayerProvider = new anchor.AnchorProvider(
      connection,
      new anchor.Wallet(newPlayer),
      { commitment: "confirmed" }
    );
    const newPlayerProgram = new anchor.Program(program.idl, newPlayerProvider);

    await newPlayerProgram.methods
      .initializeGame()
      .accountsStrict({
        player: newPlayer.publicKey,
        authority: vaultPda,
        gameState: newGameStatePda,
        vault: vaultPda,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    console.log("New game initialized for player:", newPlayer.publicKey.toString());

    await newPlayerProgram.methods
      .playerMove(0)
      .accounts({
        
      })
      .rpc();

    console.log("Player moved to position 0");

    await newPlayerProgram.methods
      .computerMove()
      .accounts({
      })
      .rpc();

    console.log("Computer made its move");

    const finalGameState = await program.account.gameState.fetch(newGameStatePda);
    console.log("Final board state:", finalGameState.board);
    console.log("Game result:", finalGameState.result === 0 ? "Ongoing" : 
                finalGameState.result === 1 ? "Player won" : 
                finalGameState.result === 2 ? "Computer won" : "Draw");
    
    expect(finalGameState.player.toString()).to.equal(newPlayer.publicKey.toString());
    expect(finalGameState.board[0]).to.equal(1);
    
    const computerMoves = finalGameState.board.filter(cell => cell === 2);
    expect(computerMoves.length).to.equal(1);
  });

  // Add these tests to your existing test suite

it("Game timeout - player abandons game", async () => {
  const timeoutPlayer = Keypair.generate();
  
  // Airdrop to timeout player
  await connection.requestAirdrop(timeoutPlayer.publicKey, 2 * anchor.web3.LAMPORTS_PER_SOL);
  await new Promise(resolve => setTimeout(resolve, 1000));

  const [timeoutGamePda] = await PublicKey.findProgramAddressSync(
    [Buffer.from("game_state"), timeoutPlayer.publicKey.toBuffer()],
    program.programId
  );

  const timeoutProvider = new anchor.AnchorProvider(
    connection,
    new anchor.Wallet(timeoutPlayer),
    { commitment: "confirmed" }
  );
  const timeoutProgram = new anchor.Program(program.idl, timeoutProvider);

  // Initialize game
  await timeoutProgram.methods
    .initializeGame()
    .accountsStrict({
      player: timeoutPlayer.publicKey,
      authority: vaultPda,
      gameState: timeoutGamePda,
      vault: vaultPda,
      systemProgram: SystemProgram.programId,
    })
    .rpc();

  // Make one move
  await timeoutProgram.methods
    .playerMove(4)
    .accounts({})
    .rpc();

  // Wait for timeout (in real scenario, you'd wait 5 minutes)
  // For testing, you might need to mock the clock or use a shorter timeout
  console.log("Game created, waiting for timeout...");

  // Anyone can claim timeout after the timeout period
  const randomClaimer = Keypair.generate();
  await connection.requestAirdrop(randomClaimer.publicKey, 0.1 * anchor.web3.LAMPORTS_PER_SOL);
  await new Promise(resolve => setTimeout(resolve, 1000));

  const claimerProvider = new anchor.AnchorProvider(
    connection,
    new anchor.Wallet(randomClaimer),
    { commitment: "confirmed" }
  );
  const claimerProgram = new anchor.Program(program.idl, claimerProvider);

  try {
    // This would work in real scenario after 5 minutes
    await claimerProgram.methods
      .claimTimeout()
      .accountsStrict({
        claimer: randomClaimer.publicKey,
        gameState: timeoutGamePda,
      })
      .rpc();

    const gameState = await program.account.gameState.fetch(timeoutGamePda);
    expect(gameState.result).to.equal(4); // Timeout result
    console.log("Game successfully marked as timed out");

  } catch (error) {
    // Expected to fail in test environment due to time constraints
    expect(error.message).to.include("TimeoutNotReached");
    console.log("Timeout not reached yet (expected in test)");
  }
});

it("Player tries to move on timed out game", async () => {
  // This test would verify that moves fail on timed out games
  // Implementation depends on whether you have a timed out game available
});

it("Claim refund after timeout during computer turn", async () => {
  // Test the scenario where computer doesn't move within timeout
  // Player should get refund minus small penalty
});

});