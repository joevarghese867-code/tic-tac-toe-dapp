

pub fn check_winner(board: &[u8; 9], symbol: u8) -> bool {
    let wins = [
        [0,1,2], [3,4,5], [6,7,8], // Rows
        [0,3,6], [1,4,7], [2,5,8], // Cols
        [0,4,8], [2,4,6],          // Diags
    ];

    wins.iter().any(|&line| {
        line.iter().all(|&i| board[i] == symbol)
    })
}

pub fn is_draw(board: &[u8; 9]) -> bool {
    board.iter().all(|&cell| cell != 0)
}

// Much simpler approach using vault balance + timestamp
pub fn find_best_move_with_vault(board: &[u8; 9], vault_balance: u64, game_created_at: i64) -> Option<u8> {
    // Use vault balance as the dynamic factor (changes every game)
    let balance_factor = (vault_balance / 1000) as usize; // Divide by 1000 to make numbers manageable
    
    // Use timestamp that changes every second
    let time_factor = game_created_at as usize;
    
    // Combine them
    let game_seed = balance_factor + time_factor;
    
    // 5% chance for easy mode
    let difficulty_check = game_seed % 20;
    
    if difficulty_check == 0 {
        return find_suboptimal_move(board, game_seed as i64);
    }
    
    find_optimal_move(board)
}

// Alternative version with better mixing
pub fn find_best_move_with_vault_v2(board: &[u8; 9], vault_balance: u64, game_created_at: i64) -> Option<u8> {
    // Convert vault balance to a manageable number (in thousandths of SOL)
    let balance_component = (vault_balance / 1000) as usize;
    
    // Use seconds directly
    let time_component = game_created_at as usize;
    
    // Mix them with different weights to avoid simple patterns
    let game_seed = (balance_component * 7 + time_component * 3) % 1000;
    
    // 5% chance for easy mode (50 out of 1000)
    let difficulty_check = game_seed % 20;
    
    if difficulty_check == 0 {
        return find_suboptimal_move(board, game_seed as i64);
    }
    
    find_optimal_move(board)
}

// Keep the old function for backwards compatibility, but make it always hard
pub fn find_best_move(board: &[u8; 9]) -> Option<u8> {
    // If called without player info, always play optimally
    find_optimal_move(board)
}

fn find_optimal_move(board: &[u8; 9]) -> Option<u8> {
    // Enhanced strategy that's much harder to beat
    
    // 1. Try to win immediately
    for i in 0..9 {
        if board[i] == 0 {
            let mut temp_board = *board;
            temp_board[i] = 2;
            if check_winner(&temp_board, 2) {
                return Some(i as u8);
            }
        }
    }
    
    // 2. Block player from winning
    for i in 0..9 {
        if board[i] == 0 {
            let mut temp_board = *board;
            temp_board[i] = 1;
            if check_winner(&temp_board, 1) {
                return Some(i as u8);
            }
        }
    }
    
    // 3. CRITICAL FIX: Check for opposite corners trap BEFORE looking for forks
    if is_opposite_corners_trap(board) {
        return Some(get_safe_edge_move(board));
    }
    
    // 4. CRITICAL: Block player's fork opportunities
    if let Some(block_fork) = find_fork_opportunity(board, 1) {
        return Some(block_fork);
    }
    
    // 5. Look for our own fork opportunities (create two winning threats)
    if let Some(fork_move) = find_fork_opportunity(board, 2) {
        return Some(fork_move);
    }
    
    // 6. Enhanced center strategy
    if board[4] == 0 {
        return Some(4);
    }
    
    // 7. If player took center, take a corner
    if board[4] == 1 {
        let corners = [0, 2, 6, 8];
        for &corner in &corners {
            if board[corner] == 0 {
                return Some(corner as u8);
            }
        }
    }
    
    // 8. Take opposite corner if player is in a corner
    let corner_pairs = [(0, 8), (2, 6), (6, 2), (8, 0)];
    for (corner, opposite) in corner_pairs {
        if board[corner] == 1 && board[opposite] == 0 {
            return Some(opposite as u8);
        }
    }
    
    // 9. Take any corner
    let corners = [0, 2, 6, 8];
    for &corner in &corners {
        if board[corner] == 0 {
            return Some(corner as u8);
        }
    }
    
    // 10. Take any side
    let sides = [1, 3, 5, 7];
    for &side in &sides {
        if board[side] == 0 {
            return Some(side as u8);
        }
    }
    
    None
}

// Enhanced function to detect opposite corners trap
fn is_opposite_corners_trap(board: &[u8; 9]) -> bool {
    // Check if player has opposite corners - this is the critical pattern to defend against
    let player_has_0_and_8 = board[0] == 1 && board[8] == 1;
    let player_has_2_and_6 = board[2] == 1 && board[6] == 1;
    
    // Only trigger this defense if we're in the dangerous situation
    // (player has opposite corners and we need to respond carefully)
    (player_has_0_and_8 || player_has_2_and_6) && 
    board.iter().filter(|&&cell| cell != 0).count() <= 3 // Early in game
}

// Enhanced function to get safe edge move for opposite corners defense
fn get_safe_edge_move(board: &[u8; 9]) -> u8 {
    // For opposite corners trap, play an edge (1, 3, 5, 7) not a corner
    // This prevents the player from creating a guaranteed fork
    let edges = [1, 3, 5, 7];
    for &edge in &edges {
        if board[edge] == 0 {
            return edge.try_into().unwrap();
        }
    }
    // Fallback - should rarely happen
    for i in 0..9 {
        if board[i] == 0 {
            return i as u8;
        }
    }
    1
}

fn find_suboptimal_move(board: &[u8; 9], seed: i64) -> Option<u8> {
    // Use seed for pseudo-randomness in suboptimal play
    let seed = (seed as u64) % 1000;
    
    // Still block immediate wins (don't make it too obvious)
    for i in 0..9 {
        if board[i] == 0 {
            let mut temp_board = *board;
            temp_board[i] = 1;
            if check_winner(&temp_board, 1) {
                return Some(i as u8);
            }
        }
    }
    
    // But make a suboptimal choice otherwise
    let available_moves: Vec<u8> = (0..9)
        .filter(|&i| board[i] == 0)
        .map(|i| i as u8)
        .collect();
    
    if !available_moves.is_empty() {
        // Prefer sides over corners/center for suboptimal play
        let sides = [1, 3, 5, 7];
        let available_sides: Vec<u8> = sides
            .iter()
            .filter(|&&pos| board[pos as usize] == 0)
            .map(|&pos| pos)
            .collect();
        
        if !available_sides.is_empty() && seed % 100 < 70 {
            let idx = (seed as usize) % available_sides.len();
            return Some(available_sides[idx]);
        }
        
        // Otherwise pick a "random" available move using seed
        let idx = (seed as usize) % available_moves.len();
        return Some(available_moves[idx]);
    }
    
    None
}

fn find_fork_opportunity(board: &[u8; 9], player: u8) -> Option<u8> {
    // A fork is a move that creates two winning opportunities
    for i in 0..9 {
        if board[i] == 0 {
            let mut temp_board = *board;
            temp_board[i] = player;
            
            let mut winning_moves = 0;
            for j in 0..9 {
                if temp_board[j] == 0 {
                    let mut test_board = temp_board;
                    test_board[j] = player;
                    if check_winner(&test_board, player) {
                        winning_moves += 1;
                    }
                }
            }
            
            if winning_moves >= 2 {
                return Some(i as u8);
            }
        }
    }
    None
}