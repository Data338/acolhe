/**
 * Entry point browser-safe do dominio.
 *
 * Exporta os value objects, a hierarquia de registro profissional e o relogio.
 * NAO exporta `./cifra/cifrador`: ele importa `node:crypto` e quebraria o
 * bundle do navegador. O front importa `@acolhe/domain/browser`.
 */
export * from './erros';
export * from './valor/cpf';
export * from './valor/dinheiro';
export * from './registro/registro-profissional';
export * from './tempo/relogio';
