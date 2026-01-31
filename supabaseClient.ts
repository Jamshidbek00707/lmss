
import { createClient } from '@supabase/supabase-js';

// Default fallback values
const DEFAULT_URL = 'https://qukrcpztlzwtlugcfiml.supabase.co';
const DEFAULT_KEY = 'sb_publishable_HkqF3HuGybba3D7MgdaoHQ_H986Hyuv';

// Check for user-configured credentials in localStorage
const getSupabaseConfig = () => {
  const savedUrl = localStorage.getItem('supabase_url');
  const savedKey = localStorage.getItem('supabase_key');
  return {
    url: savedUrl || DEFAULT_URL,
    key: savedKey || DEFAULT_KEY
  };
};

const config = getSupabaseConfig();

export const supabase = createClient(config.url, config.key);

/**
 * Re-initializes the connection (requires page reload to take full effect in existing components)
 */
export const updateSupabaseConfig = (url: string, key: string) => {
  localStorage.setItem('supabase_url', url);
  localStorage.setItem('supabase_key', key);
  window.location.reload(); // Force reload to apply new connection to the entire app
};
