# Polymarket CLI Skill

A comprehensive CLI for interacting with Polymarket - trading prediction markets, managing positions, and analyzing performance.

## Current Status

✅ **Working Features:**
- Account balances (USDC.e and POL)  
- Market search and information
- Orderbook data and price checking
- 15-minute window tracking
- Position redemption and approval
- Basic analytics

⚠️ **Limited Features:**
- Trading commands (buy/sell/cancel) - requires authenticated CLOB client setup
- Trade history and PnL calculation - needs proper API authentication  
- Position tracking - requires maintaining trade database

The current implementation provides a solid foundation with read-only market data and blockchain interactions working fully.

## Installation & Setup

```bash
cd /root/.openclaw/workspace/skills/polymarket/
npm install
```

## Environment Requirements

Requires `POLYMARKET_PRIVATE_KEY` in `/root/.openclaw/.env` file.

## Usage

All commands output structured JSON for easy parsing. Use the shell wrapper or direct invocation:

```bash
# Via shell wrapper (recommended)
./polymarket.sh <command> [args]

# Direct invocation
npx ts-node cli.ts <command> [args]
```

## Commands Reference

### Account Management

#### `polymarket balance`
Get wallet balances and address info.

**Example output:**
```json
{
  "address": "0x493b56b1c51c7372d5781679b1D7ad53332DE112",
  "usdc_balance": "1000.500000",
  "pol_balance": "25.123456789",
  "usdc_raw": "1000500000",
  "pol_raw": "25123456789000000000"
}
```

#### `polymarket positions`
List all current conditional token positions.

**Example output:**
```json
{
  "positions": [
    {
      "token_id": "123456",
      "balance": "1000000",
      "formatted_balance": "1.000000"
    }
  ]
}
```

#### `polymarket trades [--limit N]`
Get recent trade history (default limit: 50).

**Example:**
```bash
polymarket trades --limit 10
```

#### `polymarket orders`
List all open orders.

### Trading

#### `polymarket buy <tokenId> <amount_usdc> <price>`
Place a GTC buy order.

**Example:**
```bash
polymarket buy 123456 100 0.55
```

#### `polymarket sell <tokenId> <amount_shares> <price>`
Place a GTC sell order.

**Example:**
```bash
polymarket sell 123456 100 0.65
```

#### `polymarket cancel <orderId>`
Cancel a specific order.

#### `polymarket cancel-all`
Cancel all open orders.

### Market Discovery

#### `polymarket search <query>`
Search active markets by keyword.

**Example:**
```bash
polymarket search "2024 election"
```

#### `polymarket market <slug_or_conditionId>`
Get detailed market information.

**Example:**
```bash
polymarket market "will-bitcoin-hit-100k-by-2024"
```

#### `polymarket price <slug>`
Quick price check for both outcomes.

#### `polymarket book <tokenId> [--depth N]`
Full orderbook analysis with liquidity depth (default depth: 10).

**Example:**
```bash
polymarket book 123456 --depth 5
```

### 15-Minute Crypto Windows (Sniping)

#### `polymarket window [--asset btc|eth|sol]`
Get current 15-minute window information.

**Example:**
```bash
polymarket window --asset btc
```

**Example output:**
```json
{
  "asset": "btc",
  "window_start": 1726234500,
  "window_end": 1726235400,
  "time_remaining": 267,
  "slug": "btc-updown-15m-1726234500",
  "condition_id": "0x...",
  "outcomes": [...],
  "prices": [...]
}
```

#### `polymarket snipe <asset> <direction> <amount_usdc>`
Place aggressive order on current window.

**Example:**
```bash
polymarket snipe btc up 50
```

### Position Management

#### `polymarket approve`
Approve USDC.e spending for exchanges (required before trading).

#### `polymarket redeem <conditionId>`
Redeem positions for a resolved market.

#### `polymarket redeem-all [--windows N]`
Auto-redeem all resolved positions from recent windows (default: 10).

**Example:**
```bash
polymarket redeem-all --windows 5
```

### Analytics

#### `polymarket pnl [--since <date>]`
Calculate profit/loss and trading statistics.

**Example:**
```bash
polymarket pnl --since 2024-01-01
```

#### `polymarket leaderboard [--limit N]`
Top traders leaderboard (default limit: 10).

## Common Workflows

### 1. Initial Setup
```bash
# Check balance and approve spending
polymarket balance
polymarket approve
```

### 2. Market Research
```bash
# Search for markets
polymarket search "crypto price"

# Get detailed market info
polymarket market "btc-updown-15m-1726234500"

# Check current prices and liquidity
polymarket price "btc-updown-15m-1726234500"
polymarket book 123456 --depth 10
```

### 3. 15-Min Crypto Sniping
```bash
# Check current window
polymarket window --asset btc

# Place sniper order if time remaining > 60 seconds
polymarket snipe btc up 100
```

### 4. Position Management
```bash
# Check positions
polymarket positions

# Redeem resolved positions
polymarket redeem-all --windows 20
```

### 5. Performance Analysis
```bash
# Recent trades
polymarket trades --limit 50

# Calculate PnL
polymarket pnl --since 2024-01-01

# Check leaderboard ranking
polymarket leaderboard --limit 50
```

## Error Handling

All errors are returned as JSON to stderr:
```json
{
  "error": "Failed to place order: insufficient balance"
}
```

## Key Features

- **Blockchain Integration**: Direct interaction with Polygon contracts
- **CLOB Trading**: Full order management via Polymarket's CLOB API  
- **15-Min Windows**: Specialized commands for crypto price prediction sniping
- **Auto-Redemption**: Batch redemption of resolved positions
- **Analytics**: Comprehensive PnL and performance tracking
- **Gas Optimization**: Smart gas pricing with legacy transaction support

## Security Notes

- Private keys are loaded from environment variables only
- All transactions use type 0 (legacy) for Polygon compatibility
- USDC.e approvals use specific amounts to avoid revert issues
- Gas prices automatically adjust to network conditions (minimum 25 gwei)

## Technical Details

- **Chain**: Polygon (ID: 137)
- **Collateral**: USDC.e (6 decimals)
- **Fee Rate**: 1000 basis points (required by CLOB)
- **Gas Strategy**: networkGas × 2, minimum 25 gwei
- **Order Type**: GTC (Good Till Canceled) by default