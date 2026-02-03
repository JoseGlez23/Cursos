// src/screens/CourseDetailScreen.js
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  ActivityIndicator,
  StatusBar,
  Dimensions,
  Platform,
  SafeAreaView,
  Animated,
  Modal,
  Alert,
} from "react-native";
import Icon from "react-native-vector-icons/MaterialIcons";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useCourses } from "../context/CourseContext"; // ← Usamos el context de cursos
import { supabase } from "../utils/supabase";

const { width, height } = Dimensions.get("window");

export default function CourseDetailScreen({ route, navigation }) {
  const { courseId, courseData } = route.params || {};
  const { user } = useAuth();
  const { colors, isDarkMode } = useTheme();

  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEnrolled, setIsEnrolled] = useState(false); // ¿Ya está inscrito?
  const [selectedImage, setSelectedImage] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [enrolling, setEnrolling] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadCourse();
  }, [courseId]);

  const loadCourse = async () => {
    try {
      setLoading(true);

      // Cargar curso por ID
      const { data, error } = await supabase
        .from("courses")
        .select(
          `
          *,
          category:categories(name, description)
        `,
        )
        .eq("id", courseId)
        .single();

      if (error) throw error;
      if (!data) throw new Error("Curso no encontrado");

      setCourse(data);

      // Verificar si el usuario ya está inscrito
      if (user?.id) {
        const { data: enrollment } = await supabase
          .from("enrollments")
          .select("id")
          .eq("client_id", user.id)
          .eq("course_id", courseId)
          .maybeSingle();

        setIsEnrolled(!!enrollment);
      }

      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }).start();
    } catch (err) {
      console.error("Error cargando curso:", err);
      Alert.alert("Error", "No pudimos cargar los detalles del curso");
    } finally {
      setLoading(false);
    }
  };

  const handleEnroll = async () => {
    if (!user) {
      Alert.alert("Inicia sesión", "Necesitas iniciar sesión para inscribirte");
      navigation.navigate("AuthScreen");
      return;
    }

    if (isEnrolled) {
      Alert.alert(
        "¡Ya estás inscrito!",
        "Puedes ver el curso desde tu historial",
      );
      navigation.navigate("EnrollmentHistoryScreen");
      return;
    }

    setEnrolling(true);

    try {
      if (course.price === 0) {
        // Inscripción gratis
        const { error } = await supabase.from("enrollments").insert({
          client_id: user.id,
          course_id: course.id,
          price_paid: 0,
          payment_status: "paid",
          enrolled_at: new Date().toISOString(),
        });

        if (error) throw error;

        setIsEnrolled(true);
        Alert.alert("¡Inscrito!", "Accede al curso desde tu historial", [
          {
            text: "Ver curso",
            onPress: () =>
              navigation.navigate("CourseViewScreen", { courseId: course.id }),
          },
          { text: "OK" },
        ]);
      } else {
        // Redirigir a pago
        navigation.navigate("PaymentScreen", {
          courseId: course.id,
          amount: course.price,
          courseTitle: course.title,
        });
      }
    } catch (err) {
      console.error("Error inscribiendo:", err);
      Alert.alert("Error", "No pudimos procesar la inscripción");
    } finally {
      setEnrolling(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: colors.background }]}
      >
        <ActivityIndicator
          size="large"
          color={colors.primary}
          style={{ flex: 1 }}
        />
      </SafeAreaView>
    );
  }

  if (!course) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: colors.background }]}
      >
        <Text
          style={{ color: colors.text, textAlign: "center", marginTop: 50 }}
        >
          Curso no encontrado
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Imagen principal / cover */}
        <View style={styles.headerImageContainer}>
          {course.cover_url || course.thumbnail_url || course.images?.[0] ? (
            <Image
              source={{
                uri:
                  course.cover_url || course.thumbnail_url || course.images[0],
              }}
              style={styles.coverImage}
              resizeMode="cover"
            />
          ) : (
            <View
              style={[
                styles.placeholderImage,
                { backgroundColor: colors.card },
              ]}
            >
              <Icon
                name="book-education-outline"
                size={80}
                color={colors.textSecondary}
              />
            </View>
          )}

          {/* Overlay con título */}
          <View style={styles.overlay}>
            <Text style={styles.courseTitle}>{course.title}</Text>
            {course.subtitle && (
              <Text style={styles.courseSubtitle}>{course.subtitle}</Text>
            )}
          </View>
        </View>

        {/* Info rápida */}
        <View style={[styles.infoCard, { backgroundColor: colors.card }]}>
          <View style={styles.infoRow}>
            <Icon name="tag" size={20} color={colors.primary} />
            <Text style={[styles.infoText, { color: colors.text }]}>
              {course.category?.name || "Sin categoría"}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Icon name="clock-outline" size={20} color={colors.primary} />
            <Text style={[styles.infoText, { color: colors.text }]}>
              {course.duration_hours
                ? `${course.duration_hours} horas`
                : "Duración variable"}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Icon name="school" size={20} color={colors.primary} />
            <Text style={[styles.infoText, { color: colors.text }]}>
              Nivel:{" "}
              {course.level?.charAt(0).toUpperCase() + course.level?.slice(1) ||
                "Todos los niveles"}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Icon name="translate" size={20} color={colors.primary} />
            <Text style={[styles.infoText, { color: colors.text }]}>
              {course.language || "Español"}
            </Text>
          </View>
        </View>

        {/* Precio y botón de inscripción */}
        <View style={[styles.priceSection, { backgroundColor: colors.card }]}>
          <View>
            {course.price > 0 ? (
              <>
                <Text
                  style={[styles.priceLabel, { color: colors.textSecondary }]}
                >
                  Precio
                </Text>
                <Text style={[styles.price, { color: colors.primary }]}>
                  ${course.price.toFixed(2)}
                </Text>
              </>
            ) : (
              <Text style={[styles.freePrice, { color: "#10b981" }]}>
                GRATIS
              </Text>
            )}
          </View>

          <TouchableOpacity
            style={[
              styles.enrollButton,
              {
                backgroundColor: isEnrolled ? "#10b981" : colors.primary,
                opacity: enrolling ? 0.7 : 1,
              },
            ]}
            onPress={handleEnroll}
            disabled={enrolling || isEnrolled}
          >
            {enrolling ? (
              <ActivityIndicator color="#fff" />
            ) : isEnrolled ? (
              <Text style={styles.enrollButtonText}>
                Ya inscrito - Ver curso
              </Text>
            ) : (
              <Text style={styles.enrollButtonText}>
                {course.price > 0
                  ? "Inscribirse y pagar"
                  : "Inscribirse gratis"}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Descripción */}
        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Descripción
          </Text>
          <Text style={[styles.description, { color: colors.textSecondary }]}>
            {course.description || "No hay descripción disponible."}
          </Text>
        </View>

        {/* Vista previa de lecciones */}
        {course.lessons?.length > 0 && (
          <View style={[styles.section, { backgroundColor: colors.card }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Contenido del curso
            </Text>
            {course.lessons.map((lesson, index) => (
              <View key={index} style={styles.lessonItem}>
                <View style={styles.lessonNumber}>
                  <Text style={styles.lessonNumberText}>{index + 1}</Text>
                </View>
                <Text style={[styles.lessonTitle, { color: colors.text }]}>
                  {lesson.title}
                </Text>
                {lesson.duration_min && (
                  <Text
                    style={[
                      styles.lessonDuration,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {lesson.duration_min} min
                  </Text>
                )}
                {lesson.is_preview && (
                  <View style={styles.previewBadge}>
                    <Text style={styles.previewText}>Vista previa</Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Botón para ver más detalles o inscribirse (si no está arriba) */}
        {!isEnrolled && (
          <TouchableOpacity
            style={[
              styles.bigEnrollButton,
              { backgroundColor: colors.primary },
            ]}
            onPress={handleEnroll}
            disabled={enrolling}
          >
            {enrolling ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.bigEnrollText}>
                {course.price > 0 ? "Inscribirse ahora" : "Empezar gratis"}
              </Text>
            )}
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: { paddingBottom: 100 },
  headerImageContainer: {
    height: height * 0.35,
    position: "relative",
  },
  coverImage: {
    width: "100%",
    height: "100%",
  },
  placeholderImage: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  overlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  courseTitle: {
    fontSize: 28,
    fontWeight: "900",
    color: "#fff",
    marginBottom: 8,
  },
  courseSubtitle: {
    fontSize: 16,
    color: "#ddd",
  },
  infoCard: {
    margin: 20,
    padding: 20,
    borderRadius: 16,
    elevation: 3,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 8,
    gap: 12,
  },
  infoText: {
    fontSize: 16,
    fontWeight: "600",
  },
  priceSection: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 20,
    marginVertical: 10,
    padding: 20,
    borderRadius: 16,
    elevation: 3,
  },
  priceLabel: { fontSize: 14, marginBottom: 4 },
  price: { fontSize: 32, fontWeight: "900" },
  freePrice: { fontSize: 32, fontWeight: "900" },
  enrollButton: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  enrollButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
  },
  section: {
    marginHorizontal: 20,
    marginVertical: 10,
    padding: 20,
    borderRadius: 16,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 16,
  },
  description: {
    fontSize: 16,
    lineHeight: 24,
  },
  lessonItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  lessonNumber: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#3b82f6",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  lessonNumberText: {
    color: "#fff",
    fontWeight: "bold",
  },
  lessonTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
  },
  lessonDuration: {
    fontSize: 14,
    marginLeft: 12,
  },
  previewBadge: {
    backgroundColor: "#10b981",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 12,
  },
  previewText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },
  bigEnrollButton: {
    margin: 20,
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: "center",
    elevation: 4,
  },
  bigEnrollText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "800",
  },
});
