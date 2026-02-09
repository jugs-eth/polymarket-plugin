#!/usr/bin/env node

import { config } from 'dotenv';
config({ path: '/root/.openclaw/.env' });
import { ethers } from 'ethers';
import { ClobClient, Chain } from '@polymarket/clob-client';
import axios from 'axios';

// Configuration
const CONFIG = {
  CLOB_HOST: 'https://clob.polymarket.com',
  GAMMA_API: 'https://gamma-api.polymarket.com',
  RPC: 'https://polygon-bor-rpc.publicnode.com',
  CHAIN_ID: 137,
  
  // Contract addresses
  USDC_E: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
  CTF: '0x4D97DCd97eC945f40cF65F87097ACe5EA0476045',
  CTF_EXCHANGE: '0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E',
  NEGRISK_EXCHANGE: '0xC5d563A36AE78145C45a50134d48A1215220f80a',
  
  // Trading params
  MIN_GAS_PRICE: ethers.utils.parseUnits('25', 'gwei'),
  APPROVE_AMOUNT: ethers.utils.parseUnits('1000000', 6), // 1M USDC.e
};

// Contract ABIs (minimal)
const ERC20_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
];

const CTF_ABI = [
  'function balanceOf(address owner, uint256 id) view returns (uint256)',
  'function balanceOfBatch(address[] owners, uint256[] ids) view returns (uint256[])',
  'function redeemPositions(address collateralToken, bytes32 parentCollectionId, bytes32 conditionId, uint256[] indexSets) returns (uint256[])',
];

class PolymarketCLI {
  private provider: ethers.providers.JsonRpcProvider;
  private wallet: ethers.Wallet;
  private clobClient: ClobClient;
  private usdcContract: ethers.Contract;
  private ctfContract: ethers.Contract;

  constructor() {
    const privateKey = process.env.POLYMARKET_PRIVATE_KEY;
    if (!privateKey) {
      throw new Error('POLYMARKET_PRIVATE_KEY environment variable required');
    }

    this.provider = new ethers.providers.JsonRpcProvider(CONFIG.RPC);
    this.wallet = new ethers.Wallet(privateKey, this.provider);
    
    // Initialize CLOB client (read-only for now)
    this.clobClient = new ClobClient(
      CONFIG.CLOB_HOST,
      CONFIG.CHAIN_ID as Chain
    );
    
    // Contract instances
    this.usdcContract = new ethers.Contract(CONFIG.USDC_E, ERC20_ABI, this.wallet);
    this.ctfContract = new ethers.Contract(CONFIG.CTF, CTF_ABI, this.wallet);
  }

  private async getGasPrice(): Promise<ethers.BigNumber> {
    const networkGas = await this.provider.getGasPrice();
    return ethers.BigNumber.from(networkGas).mul(2).gte(CONFIG.MIN_GAS_PRICE) 
      ? networkGas.mul(2) 
      : CONFIG.MIN_GAS_PRICE;
  }

  // Account commands
  async balance(): Promise<any> {
    try {
      const nativeUsdcContract = new ethers.Contract(
        '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', // Native USDC on Polygon
        ERC20_ABI,
        this.wallet
      );

      const [usdcEBalance, nativeUsdcBalance, polBalance] = await Promise.all([
        this.usdcContract.balanceOf(this.wallet.address),
        nativeUsdcContract.balanceOf(this.wallet.address),
        this.provider.getBalance(this.wallet.address)
      ]);

      const result: any = {
        address: this.wallet.address,
        usdc_e_balance: ethers.utils.formatUnits(usdcEBalance, 6),
        native_usdc_balance: ethers.utils.formatUnits(nativeUsdcBalance, 6),
        pol_balance: ethers.utils.formatEther(polBalance),
      };

      if (parseFloat(result.native_usdc_balance) > 0) {
        result.tip = 'You have native USDC which Polymarket cannot use. Swap it to USDC.e via Uniswap V3 (fee tier 100) or the EVM wallet plugin.';
      }

      return result;
    } catch (error: any) {
      throw new Error(`Failed to get balance: ${error.message || error}`);
    }
  }

  async positions(): Promise<any> {
    try {
      // For now, return empty positions - would need to track token IDs separately
      // In a full implementation, we'd maintain a database of tokens we've traded
      return { 
        positions: [],
        note: 'Position tracking requires maintaining trade history - use Gamma API for full data'
      };
    } catch (error: any) {
      throw new Error(`Failed to get positions: ${error.message || error}`);
    }
  }

  async trades(limit: number = 50): Promise<any> {
    try {
      // This would require authenticated client - placeholder for now
      return {
        trades: [],
        note: 'Trade history requires authenticated CLOB client - implement when trading features are added'
      };
    } catch (error: any) {
      throw new Error(`Failed to get trades: ${error.message || error}`);
    }
  }

  async orders(): Promise<any> {
    try {
      // This would require authenticated client - placeholder for now
      return {
        orders: [],
        note: 'Order management requires authenticated CLOB client'
      };
    } catch (error: any) {
      throw new Error(`Failed to get orders: ${error.message || error}`);
    }
  }

  // Trading commands (placeholders)
  async buy(tokenId: string, amountUsdc: string, price: string): Promise<any> {
    throw new Error('Trading functionality not implemented - requires proper authentication setup');
  }

  async sell(tokenId: string, amountShares: string, price: string): Promise<any> {
    throw new Error('Trading functionality not implemented - requires proper authentication setup');
  }

  async cancel(orderId: string): Promise<any> {
    throw new Error('Trading functionality not implemented - requires proper authentication setup');
  }

  async cancelAll(): Promise<any> {
    throw new Error('Trading functionality not implemented - requires proper authentication setup');
  }

  // Market commands
  async search(query: string): Promise<any> {
    try {
      const response = await axios.get(`${CONFIG.GAMMA_API}/markets`, {
        params: { active: true, closed: false, archived: false, limit: 20, search: query }
      });

      const markets = response.data.results
        ?.filter((market: any) => market.outcomes?.length === 2) // Only 2-outcome markets
        .map((market: any) => ({
          slug: market.slug,
          question: market.question,
          condition_id: market.condition_id,
          outcomes: market.outcomes.map((outcome: any) => ({
            id: outcome.id,
            title: outcome.title,
            token_id: outcome.token_id,
            price: outcome.price
          })),
          end_date: market.end_date,
          resolution_date: market.resolution_date,
          resolved: market.resolved
        })) || [];

      return { markets };
    } catch (error: any) {
      throw new Error(`Failed to search markets: ${error.message || error}`);
    }
  }

  async market(slugOrConditionId: string): Promise<any> {
    try {
      let market;
      
      if (slugOrConditionId.startsWith('0x')) {
        // Search by condition ID
        const response = await axios.get(`${CONFIG.GAMMA_API}/markets`, {
          params: { condition_id: slugOrConditionId }
        });
        market = response.data.results?.[0];
      } else {
        // Search by slug
        const response = await axios.get(`${CONFIG.GAMMA_API}/markets/${slugOrConditionId}`);
        market = response.data;
      }

      if (!market) {
        throw new Error('Market not found');
      }

      return {
        slug: market.slug,
        question: market.question,
        condition_id: market.condition_id,
        outcomes: market.outcomes?.map((outcome: any) => ({
          id: outcome.id,
          title: outcome.title,
          token_id: outcome.token_id,
          price: outcome.price
        })) || [],
        end_date: market.end_date,
        resolution_date: market.resolution_date,
        resolved: market.resolved,
        payout_denominator: market.payout_denominator
      };
    } catch (error: any) {
      throw new Error(`Failed to get market: ${error.message || error}`);
    }
  }

  async book(tokenId: string, depth: number = 10): Promise<any> {
    try {
      const book = await this.clobClient.getOrderBook(tokenId);
      
      const processLevel = (level: any) => ({
        price: level.price,
        size: level.size,
        liquidity: (parseFloat(level.price || '0') * parseFloat(level.size || '0')).toFixed(2)
      });

      return {
        token_id: tokenId,
        timestamp: book.timestamp,
        bids: book.bids?.slice(0, depth).map(processLevel) || [],
        asks: book.asks?.slice(0, depth).map(processLevel) || [],
        best_bid: book.bids?.[0]?.price || null,
        best_ask: book.asks?.[0]?.price || null,
        spread: book.bids?.[0] && book.asks?.[0] 
          ? (parseFloat(book.asks[0].price) - parseFloat(book.bids[0].price)).toFixed(4)
          : null
      };
    } catch (error: any) {
      throw new Error(`Failed to get orderbook: ${error.message || error}`);
    }
  }

  async price(slug: string): Promise<any> {
    try {
      const market = await this.market(slug);
      const prices = await Promise.all(
        market.outcomes.map(async (outcome: any) => {
          try {
            const book = await this.clobClient.getOrderBook(outcome.token_id);
            return {
              outcome: outcome.title,
              token_id: outcome.token_id,
              best_bid: book.bids?.[0]?.price || null,
              best_ask: book.asks?.[0]?.price || null,
              last_price: outcome.price
            };
          } catch {
            return {
              outcome: outcome.title,
              token_id: outcome.token_id,
              best_bid: null,
              best_ask: null,
              last_price: outcome.price
            };
          }
        })
      );

      return {
        slug,
        question: market.question,
        prices
      };
    } catch (error: any) {
      throw new Error(`Failed to get prices: ${error.message || error}`);
    }
  }

  // 15-min crypto window commands
  private getCurrentWindow(): number {
    return Math.floor(Date.now() / 1000 / 900) * 900;
  }

  private getWindowSlug(asset: string, windowTime: number): string {
    return `${asset}-updown-15m-${windowTime}`;
  }

  async window(asset: string = 'btc'): Promise<any> {
    try {
      const currentWindow = this.getCurrentWindow();
      const slug = this.getWindowSlug(asset.toLowerCase(), currentWindow);
      const timeRemaining = (currentWindow + 900) - Math.floor(Date.now() / 1000);
      
      try {
        const market = await this.market(slug);
        const prices = await this.price(slug);
        
        return {
          asset: asset.toLowerCase(),
          window_start: currentWindow,
          window_end: currentWindow + 900,
          time_remaining: timeRemaining,
          slug,
          condition_id: market.condition_id,
          outcomes: market.outcomes,
          prices: prices.prices
        };
      } catch {
        // Market might not exist yet
        return {
          asset: asset.toLowerCase(),
          window_start: currentWindow,
          window_end: currentWindow + 900,
          time_remaining: timeRemaining,
          slug,
          market_exists: false
        };
      }
    } catch (error: any) {
      throw new Error(`Failed to get window info: ${error.message || error}`);
    }
  }

  async snipe(asset: string, direction: string, amountUsdc: string): Promise<any> {
    throw new Error('Trading functionality not implemented - requires proper authentication setup');
  }

  // Redemption commands
  async approve(): Promise<any> {
    try {
      const gasPrice = await this.getGasPrice();
      const results = [];
      
      // Approve CTF Exchange
      const ctfTx = await this.usdcContract.approve(CONFIG.CTF_EXCHANGE, CONFIG.APPROVE_AMOUNT, {
        gasPrice,
        type: 0,
        gasLimit: 50000
      });
      await ctfTx.wait();
      results.push({ exchange: 'CTF', tx_hash: ctfTx.hash });
      
      // Approve NegRisk Exchange
      const negRiskTx = await this.usdcContract.approve(CONFIG.NEGRISK_EXCHANGE, CONFIG.APPROVE_AMOUNT, {
        gasPrice,
        type: 0,
        gasLimit: 50000
      });
      await negRiskTx.wait();
      results.push({ exchange: 'NegRisk', tx_hash: negRiskTx.hash });
      
      return { approved: results };
    } catch (error: any) {
      throw new Error(`Failed to approve: ${error.message || error}`);
    }
  }

  async redeem(conditionId: string): Promise<any> {
    try {
      const gasPrice = await this.getGasPrice();
      
      const tx = await this.ctfContract.redeemPositions(
        CONFIG.USDC_E,
        ethers.constants.HashZero,
        conditionId,
        [1, 2],
        {
          gasPrice,
          type: 0,
          gasLimit: 300000
        }
      );
      
      const receipt = await tx.wait();
      
      return {
        condition_id: conditionId,
        tx_hash: tx.hash,
        gas_used: receipt.gasUsed.toString(),
        status: receipt.status
      };
    } catch (error: any) {
      throw new Error(`Failed to redeem: ${error.message || error}`);
    }
  }

  async redeemAll(windows: number = 10): Promise<any> {
    try {
      const assets = ['btc', 'eth', 'sol'];
      const currentWindow = this.getCurrentWindow();
      const results = [];
      let totalRecovered = ethers.BigNumber.from(0);
      
      for (const asset of assets) {
        for (let i = 1; i <= windows; i++) {
          const pastWindow = currentWindow - (i * 900);
          const slug = this.getWindowSlug(asset, pastWindow);
          
          try {
            const market = await this.market(slug);
            
            if (market.resolved && market.payout_denominator) {
              const balanceBefore = await this.usdcContract.balanceOf(this.wallet.address);
              
              await this.redeem(market.condition_id);
              
              const balanceAfter = await this.usdcContract.balanceOf(this.wallet.address);
              const recovered = balanceAfter.sub(balanceBefore);
              totalRecovered = totalRecovered.add(recovered);
              
              results.push({
                asset,
                window: pastWindow,
                slug,
                condition_id: market.condition_id,
                recovered: ethers.utils.formatUnits(recovered, 6)
              });
            }
          } catch (error) {
            // Market might not exist or not resolved, skip
          }
        }
      }
      
      return {
        windows_checked: windows,
        redeemed: results,
        total_recovered: ethers.utils.formatUnits(totalRecovered, 6)
      };
    } catch (error: any) {
      throw new Error(`Failed to redeem all: ${error.message || error}`);
    }
  }

  // Analytics commands (placeholders)
  async pnl(since?: string): Promise<any> {
    return {
      note: 'PnL calculation requires trade history - implement when trading features are added',
      period: since || 'all_time',
      total_trades: 0,
      total_volume: '0.00',
      buy_volume: '0.00',
      sell_volume: '0.00',
      net_volume: '0.00'
    };
  }

  async leaderboard(limit: number = 10): Promise<any> {
    try {
      const response = await axios.get(`${CONFIG.GAMMA_API}/leaderboard`, {
        params: { limit }
      });
      
      return {
        leaderboard: response.data.results?.map((user: any, index: number) => ({
          rank: index + 1,
          address: user.address,
          volume: user.volume,
          trades: user.trades,
          pnl: user.pnl
        })) || []
      };
    } catch (error: any) {
      throw new Error(`Failed to get leaderboard: ${error.message || error}`);
    }
  }
}

// CLI handler
async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.error('Usage: polymarket <command> [args]');
    process.exit(1);
  }
  
  const cli = new PolymarketCLI();
  const command = args[0];
  
  try {
    let result: any;
    
    switch (command) {
      // Account commands
      case 'balance':
        result = await cli.balance();
        break;
        
      case 'positions':
        result = await cli.positions();
        break;
        
      case 'trades':
        const limit = args.includes('--limit') ? parseInt(args[args.indexOf('--limit') + 1]) : 50;
        result = await cli.trades(limit);
        break;
        
      case 'orders':
        result = await cli.orders();
        break;
        
      // Trading commands
      case 'buy':
        if (args.length < 4) throw new Error('Usage: buy <tokenId> <amount_usdc> <price>');
        result = await cli.buy(args[1], args[2], args[3]);
        break;
        
      case 'sell':
        if (args.length < 4) throw new Error('Usage: sell <tokenId> <amount_shares> <price>');
        result = await cli.sell(args[1], args[2], args[3]);
        break;
        
      case 'cancel':
        if (args.length < 2) throw new Error('Usage: cancel <orderId>');
        result = await cli.cancel(args[1]);
        break;
        
      case 'cancel-all':
        result = await cli.cancelAll();
        break;
        
      // Market commands
      case 'search':
        if (args.length < 2) throw new Error('Usage: search <query>');
        result = await cli.search(args.slice(1).join(' '));
        break;
        
      case 'market':
        if (args.length < 2) throw new Error('Usage: market <slug_or_conditionId>');
        result = await cli.market(args[1]);
        break;
        
      case 'book':
        if (args.length < 2) throw new Error('Usage: book <tokenId> [--depth N]');
        const depth = args.includes('--depth') ? parseInt(args[args.indexOf('--depth') + 1]) : 10;
        result = await cli.book(args[1], depth);
        break;
        
      case 'price':
        if (args.length < 2) throw new Error('Usage: price <slug>');
        result = await cli.price(args[1]);
        break;
        
      // 15-min window commands
      case 'window':
        const asset = args.includes('--asset') ? args[args.indexOf('--asset') + 1] : 'btc';
        result = await cli.window(asset);
        break;
        
      case 'snipe':
        if (args.length < 4) throw new Error('Usage: snipe <asset> <direction> <amount_usdc>');
        result = await cli.snipe(args[1], args[2], args[3]);
        break;
        
      // Redemption commands
      case 'approve':
        result = await cli.approve();
        break;
        
      case 'redeem':
        if (args.length < 2) throw new Error('Usage: redeem <conditionId>');
        result = await cli.redeem(args[1]);
        break;
        
      case 'redeem-all':
        const windows = args.includes('--windows') ? parseInt(args[args.indexOf('--windows') + 1]) : 10;
        result = await cli.redeemAll(windows);
        break;
        
      // Analytics commands
      case 'pnl':
        const since = args.includes('--since') ? args[args.indexOf('--since') + 1] : undefined;
        result = await cli.pnl(since);
        break;
        
      case 'leaderboard':
        const lbLimit = args.includes('--limit') ? parseInt(args[args.indexOf('--limit') + 1]) : 10;
        result = await cli.leaderboard(lbLimit);
        break;
        
      default:
        throw new Error(`Unknown command: ${command}`);
    }
    
    console.log(JSON.stringify(result, null, 2));
  } catch (error: any) {
    console.error(JSON.stringify({ error: error.message || error.toString() }, null, 2));
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch((error: any) => {
    console.error(JSON.stringify({ error: error.message || error.toString() }, null, 2));
    process.exit(1);
  });
}

export { PolymarketCLI };