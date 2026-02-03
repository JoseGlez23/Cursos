// src/utils/supabase.js
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

// Las variables EXPO_PUBLIC_ están disponibles automáticamente en process.env
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// Verificación para depurar
if (!supabaseUrl || !supabaseAnonKey) {
  console.error("Faltan variables EXPO_PUBLIC_SUPABASE_* en .env");
  console.log("URL:", supabaseUrl || "NO DEFINIDA");
  console.log(
    "Anon Key:",
    supabaseAnonKey
      ? "OK (longitud:" + supabaseAnonKey.length + ")"
      : "NO DEFINIDA",
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
