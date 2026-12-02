# ADR 0004 — Refresh token com rotação atômica e revogação de família

**Status:** aceito (2026-11-27, implementado em 2026-12-01)

## Contexto

Sessão longa com refresh em localStorage é alvo comum de roubo de token. O PRD (RF004) pede
access curto, refresh com hash, rotação e detecção de reuso.

## Decisão

Refresh = `<usuario_id>.<256 bits aleatórios>`; no banco apenas `sha256(token)` em
`sessao.refresh_hash`. Access token JWT HS256 com 15 minutos. A rotação usa
`SELECT ... FOR UPDATE`; o reuso de um refresh antigo revoga a família inteira por CTE
recursiva e **o commit da revogação acontece antes do 401**, para a resposta negada não
desfazer a proteção. Refresh viaja só em cookie httpOnly, `SameSite=Strict`, `Path=/auth`.

## Consequências

- **Positivas:** token roubado e reutilizado derruba a sessão inteira; refresh nunca aparece
  em corpo JSON nem em outras rotas; logout idempotente.
- **Negativas:** exige transação por requisição de refresh; access token no cliente precisa
  ser renovado com frequência (front futuro deve tratar 401 com `/auth/refresh`).
