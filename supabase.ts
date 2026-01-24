import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://qakdoifjoykqppssiiyl.supabase.co';
const supabaseKey = 'sb_publishable_jwC0wFJcoQe2QAA8MTAqXA_PPzqLJiw';

export const supabase = createClient(supabaseUrl, supabaseKey);