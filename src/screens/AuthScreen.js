import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Animated,
  ScrollView,
  StatusBar,
  Easing,
  Vibration,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

// Colores unificados con el Dashboard
const THEME_COLORS = {
  primary: "#6366f1", 
  secondary: "#a855f7",
  error: "#EF4444",
  success: "#10B981",
};

export default function AuthScreen() {
  const { colors, isDarkMode } = useTheme();
  
  // --- LÓGICA DE BACKEND (SIN CAMBIOS) ---
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    name: "",
  });
  const [isRegister, setIsRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [notif, setNotif] = useState({ msg: "", type: "error" });
  const notifAnim = useRef(new Animated.Value(-150)).current;
  const timerRef = useRef(null);

  const { signUp, signIn, loading: authLoading } = useAuth();

  const showPopup = (msg, type = "error") => {
    if (timerRef.current) clearTimeout(timerRef.current);
    notifAnim.stopAnimation();
    setNotif({ msg: msg.toUpperCase(), type });
    Vibration.vibrate(type === "error" ? [0, 50, 50, 50] : 20);

    Animated.spring(notifAnim, {
      toValue: Platform.OS === "ios" ? 60 : 30,
      friction: 8,
      tension: 40,
      useNativeDriver: true,
    }).start();

    timerRef.current = setTimeout(() => {
      Animated.timing(notifAnim, {
        toValue: -150,
        duration: 500,
        easing: Easing.in(Easing.ease),
        useNativeDriver: true,
      }).start();
    }, 3000);
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async () => {
    if (!formData.email || !formData.password) {
      showPopup("RELLENA TODOS LOS CAMPOS");
      return;
    }
    if (isRegister) {
      if (!formData.name) { showPopup("INGRESA TU NOMBRE"); return; }
      if (formData.password !== formData.confirmPassword) { showPopup("LAS CONTRASEÑAS NO COINCIDEN"); return; }
      if (formData.password.length < 6) { showPopup("MÍNIMO 6 CARACTERES"); return; }
    }

    try {
      let result = isRegister 
        ? await signUp(formData.email, formData.password, formData.name, "client")
        : await signIn(formData.email, formData.password);

      if (result.success) {
        showPopup(result.message || "ÉXITO", "success");
        setFormData({ email: "", password: "", confirmPassword: "", name: "" });
        if (result.needsEmailVerification) {
          Alert.alert("Verificación", "Por favor revisa tu correo.");
        }
      } else {
        showPopup(`ERROR: ${result.error}`);
      }
    } catch (error) {
      showPopup("ERROR INESPERADO");
    }
  };
  // --- FIN LÓGICA BACKEND ---

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 20, useNativeDriver: true }),
    ]).start();
  }, [isRegister]);

  const renderInput = (field, icon, placeholder, isPass = false, state, setState) => (
    <View style={[styles.inputGroup, { backgroundColor: isDarkMode ? "#1A1A1A" : "#F5F7FA" }]}>
      <Ionicons name={icon} size={20} color={THEME_COLORS.primary} />
      <TextInput
        style={[styles.input, { color: colors.text }]}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        secureTextEntry={isPass && !state}
        value={formData[field]}
        onChangeText={(v) => handleInputChange(field, v)}
        autoCapitalize="none"
      />
      {isPass && (
        <TouchableOpacity onPress={() => setState(!state)}>
          <Ionicons name={state ? "eye" : "eye-off"} size={20} color="#94A3B8" />
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

      {/* POP-UP */}
      <Animated.View style={[styles.popup, { 
        transform: [{ translateY: notifAnim }],
        backgroundColor: notif.type === "error" ? THEME_COLORS.error : THEME_COLORS.success 
      }]}>
        <Ionicons name={notif.type === "error" ? "alert-circle" : "checkmark-circle"} size={22} color="#FFF" />
        <Text style={styles.popupText}>{notif.msg}</Text>
      </Animated.View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          
          {/* HEADER DE MARCA (NUEVO DISEÑO) */}
          <Animated.View style={[styles.header, { opacity: fadeAnim }]}>
            <Text style={[styles.brandName, { color: colors.text }]}>
              ACADEMY<Text style={{ color: THEME_COLORS.primary }}>PRO</Text>
            </Text>
            <View style={[styles.badge, { backgroundColor: THEME_COLORS.primary + "15" }]}>
              <Text style={[styles.badgeText, { color: THEME_COLORS.primary }]}>CURSOS DE PROGRAMACION</Text>
            </View>
          </Animated.View>

          {/* TARJETA GLASSMorphism */}
          <Animated.View style={[styles.card, { 
            backgroundColor: colors.card, 
            borderColor: colors.border,
            transform: [{ translateY: slideAnim }]
          }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {isRegister ? "CREAR CUENTA" : "INICIAR SESIÓN"}
            </Text>

            {isRegister && renderInput("name", "person-outline", "NOMBRE COMPLETO")}
            {renderInput("email", "mail-outline", "CORREO ELECTRÓNICO")}
            {renderInput("password", "lock-closed-outline", "CONTRASEÑA", true, showPassword, setShowPassword)}
            {isRegister && renderInput("confirmPassword", "shield-checkmark-outline", "CONFIRMAR", true, showConfirmPassword, setShowConfirmPassword)}

            <TouchableOpacity style={styles.actionButton} onPress={handleSubmit} disabled={authLoading}>
              <LinearGradient 
                colors={[THEME_COLORS.primary, THEME_COLORS.secondary]} 
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={styles.btnGradient}
              >
                <Text style={styles.buttonText}>
                  {authLoading ? "PROCESANDO..." : isRegister ? "REGISTRARME" : "ENTRAR"}
                </Text>
                {!authLoading && <Ionicons name="arrow-forward" size={18} color="#FFF" />}
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.switchMode} 
              onPress={() => {
                setIsRegister(!isRegister);
                setFormData({ email: "", password: "", confirmPassword: "", name: "" });
              }}
            >
              <Text style={[styles.switchText, { color: colors.textSecondary }]}>
                {isRegister ? "¿YA TIENES CUENTA? " : "¿ERES NUEVO? "}
                <Text style={{ color: THEME_COLORS.primary, fontWeight: "900" }}>
                  {isRegister ? "INICIA SESION" : "CREAR CUENTA"}
                </Text>
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { flexGrow: 1, padding: 30, justifyContent: "center" },
  header: { alignItems: "center", marginBottom: 50 },
  brandName: { fontSize: 34, fontWeight: "900", letterSpacing: 2 },
  badge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8, marginTop: 10 },
  badgeText: { fontSize: 10, fontWeight: "800", letterSpacing: 2 },
  card: { borderRadius: 32, padding: 25, borderWidth: 1, elevation: 15, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 20 },
  cardTitle: { fontSize: 20, fontWeight: "900", textAlign: "center", marginBottom: 25, letterSpacing: 1 },
  inputGroup: { flexDirection: "row", alignItems: "center", borderRadius: 16, paddingHorizontal: 15, height: 62, marginBottom: 15 },
  input: { flex: 1, marginLeft: 12, fontSize: 14, fontWeight: "600" },
  actionButton: { marginTop: 15, borderRadius: 18, overflow: "hidden", elevation: 5 },
  btnGradient: { height: 62, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 10 },
  buttonText: { color: "#FFF", fontSize: 16, fontWeight: "900", letterSpacing: 1 },
  switchMode: { marginTop: 25, alignItems: "center" },
  switchText: { fontSize: 13, fontWeight: "700" },
  popup: { position: "absolute", left: 20, right: 20, zIndex: 9999, padding: 18, borderRadius: 20, flexDirection: "row", alignItems: "center", gap: 12 },
  popupText: { color: "#FFF", fontWeight: "900", fontSize: 13, flex: 1 },
});