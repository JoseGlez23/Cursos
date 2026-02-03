// src/screens/AdminEnrollments.js
import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useTheme } from "../context/ThemeContext";

export default function AdminEnrollments() {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.text }]}>
        Panel de Inscripciones (Admin)
      </Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Aquí aparecerán todos los alumnos inscritos en tus cursos.
      </Text>
      <Text style={{ color: colors.textSecondary, marginTop: 20 }}>
        (Pantalla en desarrollo - pronto mostrará la lista real)
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: "900",
    marginBottom: 16,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 20,
  },
});