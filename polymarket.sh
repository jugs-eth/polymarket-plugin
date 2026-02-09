#!/bin/bash

# Polymarket CLI Shell Wrapper
# Usage: ./polymarket.sh <command> [args...]

cd /root/.openclaw/workspace/skills/polymarket && npx ts-node cli.ts "$@"