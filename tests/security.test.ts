import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(join(import.meta.dirname, '..', path), 'utf8');

describe('payment webhook', () => {
  const webhook = read('supabase/functions/payment-webhook/index.ts');

  it('checks the provider signature or callback token, not a shared header', () => {
    expect(webhook).toContain('PAYMONGO_WEBHOOK_SECRET');
    expect(webhook).toContain('XENDIT_CALLBACK_TOKEN');
    expect(webhook).not.toContain('x-mova-webhook-token');
  });

  it('lets the database check the amount before marking a payment paid', () => {
    expect(webhook).toContain('apply_provider_payment');
    expect(webhook).not.toMatch(/\.update\(\s*\{\s*status:\s*['"]paid/);
  });
});

describe('security migration', () => {
  const sql = read('supabase/migrations/0012_security_hardening.sql');

  it('keeps push tokens and home location out of public profiles', () => {
    expect(sql).toMatch(/create table if not exists public\.profile_private/i);
    expect(sql).toMatch(/drop column if exists expo_push_token/i);
  });

  it('does not let clients read check-in tokens or confirm session payments', () => {
    expect(sql).toMatch(/revoke select on public\.event_rsvps/i);
    expect(sql).toMatch(/grant execute on function public\.confirm_session_payment\(uuid\) to service_role/i);
  });
});
