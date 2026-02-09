# Polymarket Plugin — Setup

Welcome! Let's get you set up to trade prediction markets on Polymarket. 🦞

## Step 1: Create a Wallet

You'll need an Ethereum-compatible wallet (MetaMask, Rabby, etc.) on **Polygon** network.

If you already have one with your private key, skip to Step 2.

> **Best practice:** Create a **dedicated wallet** just for Polymarket trading. Don't use your main wallet with all your savings — keep bot funds separate from personal funds.

## Step 2: Export Your Private Key

Your private key is needed for the CLI to sign transactions. Here's how to do it safely:

1. Export your private key from your wallet app (MetaMask → Account Details → Show Private Key)
2. **Never paste it in chat or send it over any messaging app**
3. Save it directly to your server:

```bash
# SSH into your server and add it to your .env file:
echo 'POLYMARKET_PRIVATE_KEY=0xyour_private_key_here' >> /root/.openclaw/.env
```

> ⚠️ **Security:** Your private key controls your funds. If anyone gets it, they can drain your wallet. Only store it on your server's `.env` file, never in logs, chat, or version control.

## Step 3: Fund Your Wallet

Polymarket runs on **Polygon** and uses **USDC.e** (bridged USDC), NOT native USDC.

1. Send some **POL** (Polygon's native token) to your wallet for gas fees (~$1 worth is plenty)
2. Send **USDC.e** to your wallet address on Polygon
   - If you have native USDC on Polygon, swap it to USDC.e using the EVM Wallet plugin or Uniswap V3 (fee tier 100)
   - If you're sending from an exchange, make sure it sends on **Polygon network**

> ⚠️ **Important:** Binance sends **native USDC** on Polygon, not USDC.e. You'll need to swap it after receiving. The EVM Wallet plugin can do this for you.

## Step 4: Make One Trade on the Polymarket UI

Before the API works, you must:

1. Go to [polymarket.com](https://polymarket.com)
2. Connect your wallet (the same one from Step 2)
3. **Place at least one trade** from the website UI
4. This activates your CLOB API access — without it, API trading won't work

## Step 5: Approve USDC.e Spending

Run the approve command to allow Polymarket's contracts to use your USDC.e:

```bash
./polymarket.sh approve
```

This approves both the CTF Exchange and NegRisk Exchange contracts.

## Step 6: Verify Setup

```bash
# Check your balance
./polymarket.sh balance

# Check a market
./polymarket.sh window --asset btc
```

If both return valid JSON, you're good to go! 🎉

## Troubleshooting

- **"Insufficient balance"**: Make sure you have USDC.e (not native USDC) and POL for gas
- **API errors on trading**: Did you complete Step 4? You must make one trade from the UI first
- **Transaction reverts**: On Polygon, we use legacy transactions (type 0) with high gas — if it still fails, network may be congested
- **MaxUint256 approval fails**: This is a known Polygon issue — we use specific amounts (1M USDC.e) instead
