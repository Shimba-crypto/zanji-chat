import { createClient } from '@supabase/supabase-js';

// Hardcoded credentials as requested
const supabaseUrl = 'https://brzmqcnarelpdlqukvot.supabase.co';
const supabaseAnonKey = 'sb_publishable_vBNJvE1_jKo80TgwIjUp8A_O89tvu6M';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
