# ADR 0003 — Conteúdo clínico cifrado por coluna com AES-256-GCM

**Status:** aceito (2026-12-02)

## Contexto

Relatos (`interacao_ia.texto_cifrado`) e resumos (`resumo_gerado.conteudo_cifrado`) são dados
sensíveis de saúde (LGPD). O DDL exige `bytea` + `key_version` e o plano determina "dado
sensível cifrado por coluna; chaves fora do banco".

## Decisão

`apps/api/src/common/cripto.ts` cifra com AES-256-GCM e chave derivada de `ACOLHE_DATA_KEY`
(sha256). Layout: `iv(12) | tag(16) | dados`, `key_version = 1` para permitir rotação futura.
A decifragem acontece apenas no service, para o titular ou para o profissional com
consentimento vigente — nunca em log, nunca em SQL de leitura genérica.

## Consequências

- **Positivas:** dump do banco não expõe conteúdo clínico; autenticidade por tag GCM;
  rotação de chave possível por `key_version`.
- **Negativas:** sem busca por conteúdo (aceitável: não é requisito); perda da chave torna o
  dado ilegível — exige procedimento de backup da chave fora do banco. O default de dev é
  público e precisa ser trocado em qualquer ambiente real.
