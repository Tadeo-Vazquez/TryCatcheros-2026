import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage'
export { getSupabase } from '../services/supabase';

const supabaseUrl = 'sb_publishable_mAltpCyAZVRjPJZjDgr6Rg_k8PJ4jqk';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9kd3B2dnBkbXFtcW9naHl5aHlvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc1MjQzNjEsImV4cCI6MjEwMzEwMDM2MX0.GdpdwKVdEhg_Yb6t7DW2YCwrNn2Br3iLa7NnaIV-SZk';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});