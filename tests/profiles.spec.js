import { test, expect } from '@playwright/test';

// Chromium needs the environment's HTTPS proxy for remote Supabase requests.
if (process.env.HTTPS_PROXY) {
  test.use({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
}

test.describe('Supabase Profiles', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Guest can read public profiles', async ({ page }) => {
    const result = await page.evaluate(async () => {
      const { supabase } = await import('/src/utils/supabase.js');

      const { data, error } = await supabase
        .from('profiles')
        .select('id')
        .limit(1);

      return {
        success: error === null,
        validData: Array.isArray(data)
      };
    });

    expect(result.success).toBe(true);
    expect(result.validData).toBe(true);
  });

  test('Guest cannot update profiles', async ({ page }) => {
    const result = await page.evaluate(async () => {
      const { supabase } = await import('/src/utils/supabase.js');

      const { error } = await supabase
        .from('profiles')
        .update({ bio: 'Unauthorized test' })
        // Exercise UPDATE permission without matching any real row.
        .eq('id', '00000000-0000-0000-0000-000000000000')
        .neq('id', '00000000-0000-0000-0000-000000000000');

      return {
        denied: error?.code === '42501'
      };
    });

    expect(result.denied).toBe(true);
  });

  test('Guest remains unauthenticated', async ({ page }) => {
    const result = await page.evaluate(async () => {
      const { supabase } = await import('/src/utils/supabase.js');

      const { data, error } = await supabase.auth.getSession();

      return {
        guest: data.session === null,
        success: error === null
      };
    });

    expect(result.guest).toBe(true);
    expect(result.success).toBe(true);
  });

});
