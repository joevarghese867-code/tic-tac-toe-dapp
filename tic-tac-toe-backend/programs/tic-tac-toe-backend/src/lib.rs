use anchor_lang::prelude::*;
use anchor_lang::
{solana_program::native_token::LAMPORTS_PER_SOL, 
    system_program::{self, Transfer}};

pub mod helper_functions;
pub use helper_functions::*;
const GAME_TIMEOUT_SECONDS: i64 = 300;
 
declare_id!("9ZH8MZ6vUzt93fFPGMECeLh8VrXGRN9gsksJkT1gK9iA");

#[program]
pub mod tic_tac_toe {

    use super::*;

    pub fn initialize_vault(ctx: Context<InitializeVault>) ->Result<()>{

        let vault = &mut ctx.accounts.vault;
        vault.owner = ctx.accounts.owner.key();
        vault.authority = vault.key();
        vault.bump = ctx.bumps.vault;
        vault.total_amount = 0;

        Ok(())
    }

    pub fn initialize_game(ctx: Context<InitializeGame>) -> Result<()> {
    let clock = Clock::get()?;
    let game_state = &mut ctx.accounts.game_state;
    
    game_state.player = ctx.accounts.player.key();
    for i in 0..9{
        game_state.board[i] = 0;
    }
    game_state.turn = 1;
    game_state.result = 0;
    game_state.bump = ctx.bumps.game_state;
    game_state.last_move_timestamp = clock.unix_timestamp;
    game_state.created_at = clock.unix_timestamp;

    let amount = (0.1 * LAMPORTS_PER_SOL as f64) as u64;
    let vault = &mut ctx.accounts.vault;
    vault.total_amount += amount;

    system_program::transfer(
        CpiContext::new(
            ctx.accounts.system_program.to_account_info(), 
            Transfer{
                from: ctx.accounts.player.to_account_info(),
                to: ctx.accounts.vault.to_account_info()
            }
        ), 
        amount
    )?;

    Ok(())
}

    pub fn player_move(ctx:Context<PlayerMove>, pos: u8) -> Result<()>{
    let clock = Clock::get()?;
    let game_state = &mut ctx.accounts.game_state;

    // Check for timeout before processing move
    if clock.unix_timestamp - game_state.last_move_timestamp > GAME_TIMEOUT_SECONDS {
        game_state.result = 4; // Timeout
        return Err(ErrorCode::GameTimeout.into());
    }

    require!(game_state.turn == 1, ErrorCode::NotPlayerTurn);
    require!(pos < 9, ErrorCode::InvalidPosition);
    require!(game_state.board[pos as usize] == 0, ErrorCode::CellAlreadyFilled);
    require!(game_state.result == 0, ErrorCode::GameOver);

    game_state.board[pos as usize] = 1;
    game_state.last_move_timestamp = clock.unix_timestamp; // Update timestamp

    if check_winner(&game_state.board, 1){
        game_state.result = 1;
    }
    else if is_draw(&game_state.board){
        game_state.result = 3;
    }
    else {
        game_state.turn = 2;    
    }

    Ok(())
}

  pub fn computer_move(ctx: Context<ComputerMove>) -> Result<()> {
    let clock = Clock::get()?;
    let game_state = &mut ctx.accounts.game_state;

    // Check for timeout
    if clock.unix_timestamp - game_state.last_move_timestamp > GAME_TIMEOUT_SECONDS {
        game_state.result = 4; // Timeout
        return Err(ErrorCode::GameTimeout.into());
    }

    require!(game_state.turn == 2, ErrorCode::NotComputerTurn);
    require!(game_state.result == 0, ErrorCode::GameOver);
    require!(game_state.player == ctx.accounts.player.key(), ErrorCode::UnauthorizedPlayer);

    if let Some(best_pos) = find_best_move_with_vault(&game_state.board, ctx.accounts.vault.total_amount, game_state.created_at) {
        game_state.board[best_pos as usize] = 2;
        game_state.last_move_timestamp = clock.unix_timestamp; // Update timestamp

        if check_winner(&game_state.board, 2) {
            game_state.result = 2; // Computer wins
        } else if is_draw(&game_state.board) {
            game_state.result = 3; // Draw
        } else {
            game_state.turn = 1;
        }
    } else {
        return Err(ErrorCode::InvalidPosition.into());
    }

    Ok(())
}

pub fn deposit(ctx: Context<Deposit>, amount: u64) ->Result<()>{

    require!(ctx.accounts.owner.key() == ctx.accounts.vault.owner, ErrorCode::Unauthorized);

     system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(), 
                Transfer{
                    from: ctx.accounts.owner.to_account_info(),
                    to: ctx.accounts.vault.to_account_info()
                }
            ), 
            amount
        )?;

        let vault = &mut ctx.accounts.vault;
        vault.total_amount += amount;
        

    Ok(())
}

pub fn withdraw(ctx: Context<Withdraw>, amount: u64) ->Result<()>{

        require!(ctx.accounts.owner.key() == ctx.accounts.vault.owner, ErrorCode::Unauthorized);
        require!(ctx.accounts.vault.total_amount >= amount, ErrorCode::InsufficientFunds);

        let vault_account = &mut ctx.accounts.vault.to_account_info();
        let owner_account = &mut ctx.accounts.owner.to_account_info(); 

        **vault_account.try_borrow_mut_lamports()? -= amount;
        **owner_account.try_borrow_mut_lamports()? += amount;

        let vault = &mut ctx.accounts.vault;
        vault.total_amount -= amount;
        

    Ok(())
}

pub fn claim_timeout(ctx: Context<ClaimTimeout>) -> Result<()> {
    let clock = Clock::get()?;
    let game_state = &mut ctx.accounts.game_state;

    // Only allow timeout claims on ongoing games
    require!(game_state.result == 0, ErrorCode::GameOver);
    
    // Check if enough time has passed
    require!(
        clock.unix_timestamp - game_state.last_move_timestamp > GAME_TIMEOUT_SECONDS,
        ErrorCode::TimeoutNotReached
    );

    // Set game result to timeout
    game_state.result = 4;

    Ok(())
}

pub fn claim_and_close_game_state(ctx: Context<ClaimAndCloseGameState>) -> Result<()> {
    let game_state = &mut ctx.accounts.game_state;

    require!(game_state.player == ctx.accounts.player.key(), ErrorCode::UnauthorizedPlayer);
    
    // Allow claims for: player won, draw, or any timeout (computer or player)
    // Allow claims for: player won, computer won, draw, or any timeout
    require!(
        game_state.result == 1 || // Player won
        game_state.result == 2 || // Computer won - ADD THIS LINE
        game_state.result == 3 || // Draw
        game_state.result == 4,   // Any timeout (computer or player)
        ErrorCode::InvalidClaimRequest
    );

    let base_amount = (0.1 * LAMPORTS_PER_SOL as f64) as u64;
    let vault_account = &mut ctx.accounts.vault.to_account_info();
    let player_account = &mut ctx.accounts.player.to_account_info();

  let payout_amount = match game_state.result {
    1 => {
        // Player won - gets double their bet (200% return)
        base_amount * 2
    },
    2 => {
        // Computer won - player gets nothing but can close account
        0
    },
    3 => {
        // Draw - gets back 95% of their bet (5% house fee)
        let fee = (base_amount as f64 * 0.05) as u64;
        base_amount - fee
    },
    4 => {
        // Timeout occurred - check whose turn it was
        if game_state.turn == 2 {
            // Computer's turn when timeout happened - player gets refund with small penalty
            let penalty = (base_amount as f64 * 0.02) as u64; // 2% penalty
            base_amount - penalty
        } else {
            // Player's turn when timeout happened - player loses bet, gets nothing
            0
        }
    },
    _ => return Err(ErrorCode::InvalidClaimRequest.into())
};

    // Only transfer if there's a payout amount
    if payout_amount > 0 {
        // Ensure vault has sufficient funds
        require!(
            ctx.accounts.vault.total_amount >= payout_amount,
            ErrorCode::InsufficientFunds
        );

        // Manual lamport transfer from vault to player
        **vault_account.try_borrow_mut_lamports()? -= payout_amount;
        **player_account.try_borrow_mut_lamports()? += payout_amount;

        // Update vault total
        ctx.accounts.vault.total_amount -= payout_amount;
    }

    // Note: Account closure happens automatically due to `close = player` in the account constraints
    // Player always gets their rent back regardless of payout amount
    
    Ok(())
}


}

#[derive(Accounts)]
pub struct InitializeVault<'info>{

    #[account(mut)]
    pub owner: Signer<'info>,

    #[account(
        init,
        payer = owner,
        space = 8 + Vault::INIT_SPACE,
        seeds = [b"global_vault"],
        bump
    )]
    pub vault: Account<'info,Vault>,

    pub system_program: Program<'info,System>
}

#[derive(Accounts)]
pub struct InitializeGame<'info> {
    #[account(mut)]
    pub player: Signer<'info>,

    /// CHECK: This account is validated by the has_one constraint
    pub authority: UncheckedAccount<'info>,

    #[account(
        init,
        payer = player,
        space = 8 + GameState::INIT_SPACE,
        seeds = [b"game_state",player.key().as_ref()],
        bump
    )]
    pub game_state: Account<'info,GameState>,

     #[account(
        mut,
        has_one = authority,
        seeds = [b"global_vault"],
        bump = vault.bump
    )]
    pub vault: Account<'info,Vault>,

    pub system_program: Program<'info,System>,
}

#[derive(Accounts)]
pub struct PlayerMove<'info>{

    #[account(mut)]
    pub player: Signer<'info>,

     #[account(
        mut,
        seeds = [b"game_state",player.key().as_ref()],
        bump = game_state.bump
    )]
    pub game_state: Account<'info,GameState>,
}

#[derive(Accounts)]
pub struct ComputerMove<'info>{

    #[account(mut)]
    pub player: Signer<'info>,

     #[account(
        mut,
        seeds = [b"game_state",player.key().as_ref()],
        bump = game_state.bump
    )]
    pub game_state: Account<'info,GameState>,

     #[account(
        mut,
        seeds = [b"global_vault"],
        bump = vault.bump
    )]
    pub vault: Account<'info,Vault>,
}

#[derive(Accounts)]
pub struct ClaimTimeout<'info>{
    #[account(mut)]
    pub claimer: Signer<'info>, // Anyone can call this

    #[account(
        mut,
        seeds = [b"game_state", game_state.player.as_ref()],
        bump = game_state.bump
    )]
    pub game_state: Account<'info, GameState>,
}

#[derive(Accounts)]
pub struct ClaimAndCloseGameState<'info>{

    #[account(mut)]
    pub player: Signer<'info>,

    /// CHECK: This account is validated by the has_one constraint
    pub authority: UncheckedAccount<'info>,

     #[account(
        mut,
        seeds = [b"game_state",player.key().as_ref()],
        bump = game_state.bump,
        close = player
    )]
    pub game_state: Account<'info,GameState>,

     #[account(
        mut,
        has_one = authority,
        seeds = [b"global_vault"],
        bump = vault.bump
    )]
    pub vault: Account<'info,Vault>,

    pub system_program: Program<'info,System>

}

#[derive(Accounts)]
pub struct Deposit<'info>{

    /// CHECK: This account is validated by the has_one constraint
    pub authority: UncheckedAccount<'info>,

    #[account(mut)]
    pub owner: Signer<'info>,

     #[account(
        mut,
        has_one = authority,
        seeds = [b"global_vault"],
        bump = vault.bump
    )]
    pub vault: Account<'info,Vault>,

    pub system_program: Program<'info,System>

}

#[derive(Accounts)]
pub struct Withdraw<'info>{

    /// CHECK: This account is validated by the has_one constraint
    pub authority: UncheckedAccount<'info>,

    #[account(mut)]
    pub owner: Signer<'info>,

     #[account(
        mut,
        has_one = authority,
        seeds = [b"global_vault"],
        bump = vault.bump
    )]
    pub vault: Account<'info,Vault>,

    pub system_program: Program<'info,System>

}

#[account]
#[derive(InitSpace)]
pub struct GameState{
    pub player: Pubkey,
    pub board: [u8;9], // 0=empty, 1=player, 2=computer
    pub turn: u8, // 1=player, 2=computer
    pub result: u8, // 0=ongoing, 1=player won, 2=computer won, 3=draw, 4=timeout
    pub bump: u8,
    pub last_move_timestamp: i64, // Add timestamp tracking
    pub created_at: i64, // Track when game was created
}

#[account]
#[derive(InitSpace)]
pub struct Vault{
    pub owner: Pubkey,
    pub authority: Pubkey,
    pub bump: u8,
    pub total_amount: u64
}

#[error_code]
pub enum ErrorCode {
    #[msg("Not your Turn")]
    NotPlayerTurn,
    #[msg("Invalid position")]
    InvalidPosition,
    #[msg("Cell already filled")]
    CellAlreadyFilled,
    #[msg("Game Over")]
    GameOver,
    #[msg("Not computer Turn")]
    NotComputerTurn,
    #[msg("Invalid claim request")]
    InvalidClaimRequest,
    #[msg("Unauthorized player")]
    UnauthorizedPlayer,
    #[msg("Unauthorized access")]
    Unauthorized,
    #[msg("Insufficient funds")]
    InsufficientFunds,
    #[msg("Game has timed out")]
    GameTimeout,
    #[msg("Timeout period not reached yet")]
    TimeoutNotReached,
}


