import { describe, it, expect } from 'vitest';
import { isAuthorized } from '../../supabase/functions/notify-engine/auth';

const secrets = ['service-role', 'trigger-secret'];

describe('autenticação do notify-engine', () => {
  it('aceita a service role e o segredo dos gatilhos', () => {
    expect(isAuthorized('Bearer service-role', secrets)).toBe(true);
    expect(isAuthorized('Bearer trigger-secret', secrets)).toBe(true);
  });

  it('recusa chamada sem credencial, com chave anônima ou token de usuário', () => {
    expect(isAuthorized(null, secrets)).toBe(false);
    expect(isAuthorized('Bearer anon-key', secrets)).toBe(false);
    expect(isAuthorized('service-role', secrets)).toBe(false);
  });

  it('não aceita segredo ausente na configuração', () => {
    expect(isAuthorized('Bearer undefined', [undefined])).toBe(false);
    expect(isAuthorized('Bearer ', [''])).toBe(false);
  });
});
