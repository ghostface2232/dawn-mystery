import { registerHooks } from 'node:module';

// Node 24 strips the types. Match the relative TypeScript imports resolved by
// Vite in the client without starting a compiler service for the local proxy.
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (!specifier.startsWith('.') || !['ERR_MODULE_NOT_FOUND', 'ERR_UNSUPPORTED_DIR_IMPORT'].includes(error.code)) {
        throw error;
      }
      for (const suffix of ['.ts', '/index.ts']) {
        try {
          return nextResolve(specifier + suffix, context);
        } catch (candidateError) {
          if (candidateError.code !== 'ERR_MODULE_NOT_FOUND') throw candidateError;
        }
      }
      throw error;
    }
  },
});
