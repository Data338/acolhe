# Esqueleto — Entrar (implementação de rota sem destino)

**Rota:** `/entrar` · **Função única:** autenticar pela BFF · **Fonte:** PRD RF004 e spec 0009 D8/D9

Coluna de leitura de 440px: título, e-mail, senha, botão Entrar e recuperação de senha desabilitada
com “em breve”. Erros ficam no formulário, sem stack trace. O token não vai para storage. Nesta
etapa, sem painel implementado, o sucesso confirma a sessão na própria tela em vez de redirecionar
para outra rota inexistente. Estados: inicial, enviando, erro e sucesso; mobile sem scroll lateral.
