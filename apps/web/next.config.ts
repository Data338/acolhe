import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // A documentação do projeto já tem dono; não gerar um AGENTS.md a cada dev.
  agentRules: false
};

export default nextConfig;
