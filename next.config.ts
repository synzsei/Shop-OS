import type { NextConfig } from 'next'

const config: NextConfig = {
  poweredByHeader: false,
  // Agent instructions live in CLAUDE.md, so `next dev` should not write an AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
}

export default config
