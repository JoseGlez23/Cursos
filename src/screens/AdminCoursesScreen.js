// src/screens/AdminCoursesScreen.js
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator,
  SafeAreaView,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import { useCourses } from "../context/CourseContext";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { supabase } from "../utils/supabase";

export default function AdminCoursesScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { myCourses, refreshCourses, deleteCourse, updateCourse } =
    useCourses();
  const { user } = useAuth();
  const { colors, isDarkMode } = useTheme();

  const [loading, setLoading] = useState(true);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [lessonModalVisible, setLessonModalVisible] = useState(false);
  const [newLesson, setNewLesson] = useState({
    title: "",
    video_url: "",
    description: "",
    duration: "",
  });
  const [editingLessonIndex, setEditingLessonIndex] = useState(-1);

  useEffect(() => {
    loadCourses();
  }, []);

  const loadCourses = async () => {
    setLoading(true);
    await refreshCourses();
    setLoading(false);
  };

  const openEdit = (courseId) => {
    navigation.navigate("EditCourse", { courseId });
  };

  const openDeleteModal = (course) => {
    setSelectedCourse(course);
    setDeleteConfirmText("");
    setDeleteModalVisible(true);
  };

  const confirmDelete = async () => {
    if (deleteConfirmText.trim() !== selectedCourse.title.trim()) {
      Alert.alert(
        "Nombre inválido",
        "El nombre del curso no coincide. Curso no borrado.",
      );
      return;
    }

    setLoading(true);
    try {
      await deleteCourse(selectedCourse.id);
      Alert.alert("Éxito", "Curso eliminado correctamente");
      await refreshCourses();
    } catch (error) {
      Alert.alert("Error", "No se pudo eliminar el curso");
    } finally {
      setLoading(false);
      setDeleteModalVisible(false);
    }
  };

  const openLessonModal = (course, index = -1) => {
    setSelectedCourse(course);
    if (index === -1) {
      setNewLesson({ title: "", video_url: "", description: "", duration: "" });
    } else {
      setNewLesson(course.lessons[index]);
    }
    setEditingLessonIndex(index);
    setLessonModalVisible(true);
  };

  const saveLesson = async () => {
    if (!newLesson.title.trim()) {
      Alert.alert("Error", "La lección necesita un título");
      return;
    }

    const updatedLessons = [...(selectedCourse.lessons || [])];
    if (editingLessonIndex === -1) {
      updatedLessons.push(newLesson);
    } else {
      updatedLessons[editingLessonIndex] = newLesson;
    }

    try {
      await updateCourse({ ...selectedCourse, lessons: updatedLessons });
      Alert.alert("Éxito", "Lección guardada correctamente");
      await refreshCourses();
    } catch (error) {
      Alert.alert("Error", "No se pudo guardar la lección");
    } finally {
      setLessonModalVisible(false);
    }
  };

  const deleteLesson = (index) => {
    Alert.alert("Eliminar lección", "¿Estás seguro?", [
      { text: "Cancelar" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          const updatedLessons = selectedCourse.lessons.filter(
            (_, i) => i !== index,
          );
          await updateCourse({ ...selectedCourse, lessons: updatedLessons });
          Alert.alert("Éxito", "Lección eliminada");
          await refreshCourses();
        },
      },
    ]);
  };

  const renderCourse = ({ item }) => (
    <View style={[styles.courseCard, { backgroundColor: colors.card }]}>
      {/* Imagen de portada */}
      <View style={styles.thumbnailContainer}>
        {item.thumbnail_url ? (
          <Image
            source={{ uri: item.thumbnail_url }}
            style={styles.courseThumbnail}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.noImage}>
            <Icon name="image-off" size={80} color={colors.textSecondary} />
            <Text style={[styles.noImageText, { color: colors.textSecondary }]}>
              Sin portada
            </Text>
          </View>
        )}
      </View>

      {/* Título y acciones */}
      <View style={styles.courseHeader}>
        <Text
          style={[styles.courseTitle, { color: colors.text }]}
          numberOfLines={2}
        >
          {item.title}
        </Text>
        <View style={styles.courseActions}>
          <TouchableOpacity onPress={() => openEdit(item.id)}>
            <Icon name="pencil" size={24} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => openLessonModal(item)}>
            <Icon name="plus" size={24} color="#10b981" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => openDeleteModal(item)}>
            <Icon name="delete" size={24} color="#ef4444" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Información */}
      <View style={styles.courseMeta}>
        <View style={styles.metaRow}>
          <Icon name="currency-usd" size={16} color={colors.primary} />
          <Text style={[styles.metaText, { color: colors.textSecondary }]}>
            {item.price > 0 ? `$${item.price}` : "Gratis"}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Icon name="school" size={16} color={colors.primary} />
          <Text style={[styles.metaText, { color: colors.textSecondary }]}>
            {item.level?.charAt(0).toUpperCase() + item.level?.slice(1) ||
              "Todos"}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Icon name="clock-outline" size={16} color={colors.primary} />
          <Text style={[styles.metaText, { color: colors.textSecondary }]}>
            {item.duration_hours} horas
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Icon
            name="publish"
            size={16}
            color={item.is_published ? "#10b981" : "#f59e0b"}
          />
          <Text
            style={[
              styles.metaText,
              { color: item.is_published ? "#10b981" : "#f59e0b" },
            ]}
          >
            {item.is_published ? "Publicado" : "Borrador"}
          </Text>
        </View>
      </View>

      {/* Lecciones */}
      {item.lessons?.length > 0 && (
        <View style={styles.lessonsSection}>
          <Text style={[styles.lessonsHeader, { color: colors.text }]}>
            Lecciones ({item.lessons.length})
          </Text>
          {item.lessons.map((lesson, index) => (
            <View key={index} style={styles.lessonRow}>
              <View style={styles.lessonInfo}>
                <Text style={[styles.lessonName, { color: colors.text }]}>
                  {lesson.title}
                </Text>
                {lesson.duration && (
                  <Text
                    style={[
                      styles.lessonDuration,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {lesson.duration} min
                  </Text>
                )}
              </View>
              <View style={styles.lessonActions}>
                <TouchableOpacity onPress={() => openLessonModal(item, index)}>
                  <Icon name="pencil" size={18} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => deleteLesson(index)}>
                  <Icon name="delete" size={18} color="#ef4444" />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Navbar con padding dinámico */}
      <View
        style={[
          styles.navbar,
          {
            paddingTop: insets.top + 20, // ← Bajado más (20px extra)
            paddingBottom: 15,
            paddingHorizontal: 20,
            backgroundColor: colors.card,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="arrow-left" size={28} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.navbarTitle, { color: colors.text }]}>
          Mis Cursos
        </Text>
        <TouchableOpacity onPress={() => navigation.navigate("AddCourse")}>
          <Icon name="plus" size={28} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerLoading}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : myCourses.length === 0 ? (
        <View style={styles.emptyState}>
          <Icon
            name="book-multiple-outline"
            size={100}
            color={colors.textSecondary}
          />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            No tienes cursos aún
          </Text>
          <TouchableOpacity
            style={[styles.addNewBtn, { backgroundColor: colors.primary }]}
            onPress={() => navigation.navigate("AddCourse")}
          >
            <Text style={styles.addNewBtnText}>Crear mi primer curso</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={myCourses}
          renderItem={renderCourse}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + 60 },
          ]}
        />
      )}

      {/* Modal eliminar curso */}
      <Modal visible={deleteModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Eliminar curso
            </Text>
            <Text
              style={[styles.modalSubtitle, { color: colors.textSecondary }]}
            >
              Escribe el nombre exacto del curso para confirmar:
            </Text>
            <Text
              style={[styles.courseNameToConfirm, { color: colors.primary }]}
            >
              {selectedCourse?.title}
            </Text>

            <TextInput
              style={[
                styles.confirmInput,
                {
                  backgroundColor: isDarkMode ? "#1e293b" : "#f1f5f9",
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              value={deleteConfirmText}
              onChangeText={setDeleteConfirmText}
              placeholder="Nombre del curso"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setDeleteModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.deleteButton, { backgroundColor: "#ef4444" }]}
                onPress={confirmDelete}
              >
                <Text style={styles.deleteButtonText}>
                  Eliminar definitivamente
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal agregar/editar lección */}
      <Modal visible={lessonModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {editingLessonIndex === -1 ? "Nueva Lección" : "Editar Lección"}
            </Text>

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: isDarkMode ? "#1e293b" : "#f1f5f9",
                  color: colors.text,
                },
              ]}
              placeholder="Título de la lección *"
              placeholderTextColor={colors.textSecondary}
              value={newLesson.title}
              onChangeText={(t) => setNewLesson({ ...newLesson, title: t })}
            />

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: isDarkMode ? "#1e293b" : "#f1f5f9",
                  color: colors.text,
                },
              ]}
              placeholder="URL del video (opcional)"
              placeholderTextColor={colors.textSecondary}
              value={newLesson.video_url}
              onChangeText={(t) => setNewLesson({ ...newLesson, video_url: t })}
            />

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: isDarkMode ? "#1e293b" : "#f1f5f9",
                  color: colors.text,
                },
              ]}
              placeholder="Duración en minutos"
              placeholderTextColor={colors.textSecondary}
              keyboardType="number-pad"
              value={newLesson.duration}
              onChangeText={(t) => setNewLesson({ ...newLesson, duration: t })}
            />

            <TextInput
              style={[
                styles.textArea,
                {
                  backgroundColor: isDarkMode ? "#1e293b" : "#f1f5f9",
                  color: colors.text,
                },
              ]}
              placeholder="Descripción de la lección"
              placeholderTextColor={colors.textSecondary}
              multiline
              numberOfLines={4}
              value={newLesson.description}
              onChangeText={(t) =>
                setNewLesson({ ...newLesson, description: t })
              }
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setLessonModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveButton, { backgroundColor: colors.primary }]}
                onPress={saveLesson}
              >
                <Text style={styles.saveButtonText}>Guardar lección</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  navbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
  },
  navbarTitle: {
    fontSize: 20,
    fontWeight: "bold",
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  courseCard: {
    borderRadius: 16,
    marginBottom: 20,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  courseHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  courseTitle: {
    fontSize: 18,
    fontWeight: "700",
    flex: 1,
    marginRight: 12,
  },
  courseActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  thumbnailContainer: {
    width: "100%",
    height: 180,
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 12,
    backgroundColor: "#f1f5f9",
  },
  courseThumbnail: {
    width: "100%",
    height: "100%",
  },
  courseMeta: {
    marginBottom: 12,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
    gap: 8,
  },
  metaText: {
    fontSize: 14,
  },
  courseStatus: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 12,
  },
  lessonsSection: {
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  lessonsHeader: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
  },
  lessonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  lessonName: {
    fontSize: 15,
    flex: 1,
    marginRight: 12,
  },
  lessonDuration: {
    fontSize: 13,
    marginTop: 2,
  },
  lessonActions: {
    flexDirection: "row",
    gap: 16,
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
    marginTop: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 16,
    textAlign: "center",
  },
  addNewBtn: {
    marginTop: 24,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 12,
  },
  addNewBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  centerLoading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: "88%",
    maxHeight: "85%",
    borderRadius: 20,
    padding: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 12,
  },
  modalSubtitle: {
    fontSize: 15,
    marginBottom: 16,
  },
  courseNameToConfirm: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 16,
    padding: 8,
    borderRadius: 8,
    backgroundColor: "rgba(59,130,246,0.1)",
  },
  confirmInput: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    marginBottom: 24,
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  cancelButtonText: {
    fontWeight: "600",
    fontSize: 15,
  },
  deleteButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  deleteButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 15,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    marginBottom: 16,
  },
  textArea: {
    height: 120,
    textAlignVertical: "top",
  },
  saveButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  saveButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 15,
  },
});
