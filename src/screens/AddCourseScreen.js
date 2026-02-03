// src/screens/AddCourseScreen.js
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Dimensions,
  Platform,
  StatusBar,
  ActivityIndicator,
  Modal,
  Alert,
  Keyboard,
  TouchableWithoutFeedback,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import { useCourses } from "../context/CourseContext";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { supabase } from "../utils/supabase";
import "react-native-get-random-values";
import { v4 as uuidv4 } from "uuid";
import * as FileSystem from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export default function AddCourseScreen({ route, navigation }) {
  const { colors, isDarkMode } = useTheme();
  const { addCourse, updateCourse, refreshCourses } = useCourses();
  const { user } = useAuth();

  const isEdit = !!route.params?.courseId;
  const initialCourse = route.params?.courseData || {};

  const [title, setTitle] = useState(initialCourse.title || "");
  const [price, setPrice] = useState(initialCourse.price?.toString() || "0");
  const [description, setDescription] = useState(
    initialCourse.description || "",
  );
  const [images, setImages] = useState(
    initialCourse.thumbnail_url ? [initialCourse.thumbnail_url] : [],
  );
  const [level, setLevel] = useState(initialCourse.level || "principiante");
  const [durationHours, setDurationHours] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [lessons, setLessons] = useState(initialCourse.lessons || []);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [showLessonModal, setShowLessonModal] = useState(false);
  const [currentLesson, setCurrentLesson] = useState({
    title: "",
    video_url: "",
    description: "",
    duration: "",
  });
  const [editingIndex, setEditingIndex] = useState(-1);

  useEffect(() => {
    if (initialCourse.duration_hours) {
      const totalMinutes = Math.round(initialCourse.duration_hours * 60);
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      setDurationHours(hours.toString());
      setDurationMinutes(minutes.toString());
    }
  }, [initialCourse]);

  const showAlert = (title, message) => {
    Alert.alert(title, message);
  };

  const handlePickerOption = async (type) => {
    setShowPicker(false);
    let result;
    if (type === "camera") {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        showAlert("Permiso denegado", "Necesitamos acceso a la cámara");
        return;
      }
      result = await ImagePicker.launchCameraAsync({
        quality: 0.8,
        allowsEditing: true,
        aspect: [16, 9],
      });
    } else {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        showAlert("Permiso denegado", "Necesitamos acceso a la galería");
        return;
      }
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: false,
        quality: 0.8,
        aspect: [16, 9],
      });
    }

    if (!result.canceled && result.assets) {
      setImages(result.assets.map((asset) => asset.uri));
    }
  };

  const uploadImage = async (courseId) => {
    if (images.length === 0) return null;

    const imageUri = images[0];
    try {
      const base64 = await FileSystem.readAsStringAsync(imageUri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Carpeta: cursos → user_id → course_id → thumbnail_xxx.jpg
      const fileName = `cursos/${user.id}/${courseId}/thumbnail_${uuidv4()}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from("course-media")
        .upload(fileName, decode(base64), {
          contentType: "image/jpeg",
        });

      if (uploadError) {
        console.error("Error de subida:", uploadError);
        throw uploadError;
      }

      const { data: urlData } = supabase.storage
        .from("course-media")
        .getPublicUrl(fileName);

      if (!urlData.publicUrl) {
        throw new Error("No se pudo obtener la URL pública");
      }

      return urlData.publicUrl;
    } catch (error) {
      console.error("Error completo al subir imagen:", error);
      showAlert("Error al subir imagen", error.message || "Error desconocido");
      return null;
    }
  };

  const calculateTotalDuration = () => {
    const hours = parseInt(durationHours) || 0;
    const minutes = parseInt(durationMinutes) || 0;
    return hours + minutes / 60;
  };

  const handleSaveCourse = async () => {
    if (!title.trim()) {
      showAlert("Campo requerido", "El título es obligatorio");
      return;
    }
    if (title.length < 5) {
      showAlert("Título corto", "Mínimo 5 caracteres");
      return;
    }
    const priceNum = parseFloat(price);
    if (isNaN(priceNum) || priceNum < 0) {
      showAlert("Precio inválido", "Debe ser 0 o mayor");
      return;
    }
    const totalDuration = calculateTotalDuration();
    if (totalDuration <= 0) {
      showAlert("Duración inválida", "Debe ser mayor a 0");
      return;
    }

    setIsSubmitting(true);
    try {
      const courseData = {
        admin_id: user.id,
        title: title.trim(),
        description: description.trim() || null,
        price: priceNum,
        level,
        duration_hours: totalDuration,
        language: "Español",
        category_id: "programacion", // Puedes cambiarlo si cargas dinámicamente
        lessons,
        is_published: false,
      };

      let result;
      if (isEdit) {
        courseData.id = route.params.courseId;
        result = await updateCourse(courseData);
      } else {
        result = await addCourse(courseData);
      }

      if (!result.success) throw new Error(result.error || "Error al guardar");

      const courseId = result.course.id;

      if (images.length > 0 && images[0] !== initialCourse.thumbnail_url) {
        const url = await uploadImage(courseId);
        if (url) {
          await supabase
            .from("courses")
            .update({ thumbnail_url: url })
            .eq("id", courseId);
        }
      }

      await refreshCourses();
      Alert.alert(
        "Guardado",
        isEdit ? "Curso actualizado" : "Borrador creado",
        [{ text: "OK", onPress: () => navigation.goBack() }],
      );
    } catch (error) {
      console.error("Error al guardar curso:", error);
      showAlert("Error", error.message || "Error al guardar");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePublish = async () => {
    if (lessons.length === 0) {
      showAlert(
        "Faltan lecciones",
        "Agrega al menos una lección para publicar",
      );
      return;
    }
    const courseId = await handleSaveCourse();
    if (!courseId) return;

    try {
      await supabase
        .from("courses")
        .update({
          is_published: true,
          published_at: new Date().toISOString(),
        })
        .eq("id", courseId);

      Alert.alert("Publicado", "El curso ya está disponible");
      await refreshCourses();
      navigation.goBack();
    } catch (error) {
      showAlert("Error", "No se pudo publicar: " + (error.message || ""));
    }
  };

  const openLessonModal = (index = -1) => {
    if (index === -1) {
      setCurrentLesson({
        title: "",
        video_url: "",
        description: "",
        duration: "",
      });
    } else {
      setCurrentLesson(lessons[index]);
    }
    setEditingIndex(index);
    setShowLessonModal(true);
  };

  const saveLesson = () => {
    if (!currentLesson.title.trim()) {
      showAlert("Falta título", "La lección necesita un título");
      return;
    }
    const updated = [...lessons];
    if (editingIndex === -1) {
      updated.push(currentLesson);
    } else {
      updated[editingIndex] = currentLesson;
    }
    setLessons(updated);
    setShowLessonModal(false);
  };

  const cancelLesson = () => {
    setShowLessonModal(false);
  };

  const deleteLesson = (index) => {
    Alert.alert("Eliminar", "¿Seguro que quieres eliminar esta lección?", [
      { text: "Cancelar" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: () => {
          setLessons(lessons.filter((_, i) => i !== index));
        },
      },
    ]);
  };

  const moveLesson = (index, direction) => {
    const updated = [...lessons];
    if (direction === "up" && index > 0) {
      [updated[index - 1], updated[index]] = [
        updated[index],
        updated[index - 1],
      ];
    } else if (direction === "down" && index < updated.length - 1) {
      [updated[index], updated[index + 1]] = [
        updated[index + 1],
        updated[index],
      ];
    }
    setLessons(updated);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 120 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* PORTADA */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Portada del Curso
          </Text>
          {images.length === 0 ? (
            <TouchableOpacity
              style={styles.uploadBox}
              onPress={() => setShowPicker(true)}
            >
              <Icon name="image-plus" size={40} color={colors.primary} />
              <Text style={[styles.uploadText, { color: colors.text }]}>
                Agregar portada
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                1280×720 recomendado
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={{ position: "relative" }}>
              <Image source={{ uri: images[0] }} style={styles.previewImage} />
              <TouchableOpacity
                style={styles.changeBtn}
                onPress={() => setShowPicker(true)}
              >
                <Text style={{ color: "#fff", fontWeight: "600" }}>
                  Cambiar
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => setImages([])}
              >
                <Icon name="delete" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* FORMULARIO */}
        <View style={styles.form}>
          <Text style={styles.label}>Título del curso *</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: isDarkMode ? "#1e293b" : "#f8fafc",
                color: colors.text,
              },
            ]}
            placeholder="Ej: React Native desde cero 2026"
            placeholderTextColor="#94a3b8"
            value={title}
            onChangeText={setTitle}
          />

          <Text style={styles.label}>Precio (MXN)</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: isDarkMode ? "#1e293b" : "#f8fafc",
                color: colors.text,
              },
            ]}
            placeholder="0.00 (0 = gratis)"
            placeholderTextColor="#94a3b8"
            keyboardType="decimal-pad"
            value={price}
            onChangeText={setPrice}
          />

          <Text style={styles.label}>Nivel</Text>
          <View style={styles.levelRow}>
            {["principiante", "intermedio", "avanzado"].map((lvl) => (
              <TouchableOpacity
                key={lvl}
                style={[
                  styles.levelBtn,
                  {
                    backgroundColor:
                      level === lvl
                        ? colors.primary
                        : isDarkMode
                          ? "#1e293b"
                          : "#f1f5f9",
                  },
                ]}
                onPress={() => setLevel(lvl)}
              >
                <Text style={{ color: level === lvl ? "#fff" : colors.text }}>
                  {lvl.charAt(0).toUpperCase() + lvl.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Duración total</Text>
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            <TextInput
              style={[
                styles.durationInput,
                {
                  backgroundColor: isDarkMode ? "#1e293b" : "#f8fafc",
                  color: colors.text,
                },
              ]}
              placeholder="0"
              keyboardType="number-pad"
              value={durationHours}
              onChangeText={setDurationHours}
            />
            <Text style={{ color: colors.textSecondary }}>horas y</Text>
            <TextInput
              style={[
                styles.durationInput,
                {
                  backgroundColor: isDarkMode ? "#1e293b" : "#f8fafc",
                  color: colors.text,
                },
              ]}
              placeholder="0"
              keyboardType="number-pad"
              value={durationMinutes}
              onChangeText={(t) => parseInt(t) < 60 && setDurationMinutes(t)}
            />
            <Text style={{ color: colors.textSecondary }}>minutos</Text>
          </View>
          <Text
            style={{ color: colors.textSecondary, fontSize: 12, marginTop: 4 }}
          >
            Total: {calculateTotalDuration().toFixed(2)} horas
          </Text>

          <Text style={styles.label}>Descripción</Text>
          <TextInput
            style={[
              styles.textArea,
              {
                backgroundColor: isDarkMode ? "#1e293b" : "#f8fafc",
                color: colors.text,
              },
            ]}
            placeholder="¿Qué aprenderán los alumnos? Objetivos, contenido..."
            placeholderTextColor="#94a3b8"
            multiline
            value={description}
            onChangeText={setDescription}
          />

          {/* LECCIONES */}
          <View style={{ marginTop: 30 }}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Lecciones ({lessons.length})
              </Text>
              <TouchableOpacity
                style={[styles.addBtn, { backgroundColor: colors.primary }]}
                onPress={() => openLessonModal()}
              >
                <Icon name="plus" size={20} color="#fff" />
                <Text style={{ color: "#fff", marginLeft: 6 }}>Agregar</Text>
              </TouchableOpacity>
            </View>

            {lessons.length === 0 ? (
              <View style={{ alignItems: "center", padding: 40 }}>
                <Icon name="book-open-variant" size={60} color="#94a3b8" />
                <Text style={{ color: colors.textSecondary, marginTop: 16 }}>
                  Aún no hay lecciones
                </Text>
              </View>
            ) : (
              lessons.map((lesson, i) => (
                <View
                  key={i}
                  style={[styles.lessonCard, { backgroundColor: colors.card }]}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ color: colors.primary, fontWeight: "600" }}>
                      Lección {i + 1}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 12 }}>
                      <TouchableOpacity
                        onPress={() => moveLesson(i, "up")}
                        disabled={i === 0}
                      >
                        <Icon
                          name="arrow-up"
                          size={20}
                          color={i === 0 ? "#666" : colors.primary}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => moveLesson(i, "down")}
                        disabled={i === lessons.length - 1}
                      >
                        <Icon
                          name="arrow-down"
                          size={20}
                          color={
                            i === lessons.length - 1 ? "#666" : colors.primary
                          }
                        />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => openLessonModal(i)}>
                        <Icon name="pencil" size={20} color={colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => deleteLesson(i)}>
                        <Icon name="delete" size={20} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                  </View>
                  <Text
                    style={{
                      color: colors.text,
                      fontWeight: "600",
                      marginTop: 8,
                    }}
                  >
                    {lesson.title}
                  </Text>
                  {lesson.description ? (
                    <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                      {lesson.description}
                    </Text>
                  ) : null}
                  <Text
                    style={{
                      color: lesson.video_url
                        ? colors.primary
                        : colors.textSecondary,
                      fontSize: 12,
                      marginTop: 4,
                    }}
                  >
                    {lesson.video_url ? "Video incluido" : "Sin video"} •{" "}
                    {lesson.duration || 0} min
                  </Text>
                </View>
              ))
            )}
          </View>
        </View>

        {/* BOTONES FINALES FIJOS */}
        <View style={styles.fixedButtons}>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: colors.primary, flex: 2 }]}
            onPress={handleSaveCourse}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>Guardar Borrador</Text>
            )}
          </TouchableOpacity>
          {lessons.length > 0 && (
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: "#10b981", flex: 1 }]}
              onPress={handlePublish}
              disabled={isSubmitting}
            >
              <Text style={styles.btnText}>Publicar</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* MODAL IMAGEN */}
      <Modal visible={showPicker} transparent animationType="slide">
        <TouchableWithoutFeedback onPress={() => setShowPicker(false)}>
          <View style={styles.modalOverlay}>
            <View
              style={[styles.modalContent, { backgroundColor: colors.card }]}
            >
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Seleccionar portada
              </Text>
              <View style={{ flexDirection: "row", gap: 20, marginTop: 20 }}>
                <TouchableOpacity
                  style={styles.modalBtn}
                  onPress={() => handlePickerOption("camera")}
                >
                  <Icon name="camera" size={32} color="#fff" />
                  <Text style={{ color: "#fff", marginTop: 8 }}>Cámara</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.modalBtn}
                  onPress={() => handlePickerOption("library")}
                >
                  <Icon name="image-multiple" size={32} color="#fff" />
                  <Text style={{ color: "#fff", marginTop: 8 }}>Galería</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={{ marginTop: 30 }}
                onPress={() => setShowPicker(false)}
              >
                <Text style={{ color: colors.text }}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* MODAL LECCIÓN */}
      <Modal visible={showLessonModal} transparent animationType="slide">
        <TouchableWithoutFeedback onPress={cancelLesson}>
          <View style={styles.modalOverlay}>
            <View
              style={[styles.modalContent, { backgroundColor: colors.card }]}
            >
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {editingIndex === -1 ? "Nueva Lección" : "Editar Lección"}
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: isDarkMode ? "#1e293b" : "#f8fafc",
                    color: colors.text,
                  },
                ]}
                placeholder="Título de la lección *"
                value={currentLesson.title}
                onChangeText={(t) =>
                  setCurrentLesson({ ...currentLesson, title: t })
                }
              />
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: isDarkMode ? "#1e293b" : "#f8fafc",
                    color: colors.text,
                  },
                ]}
                placeholder="URL del video (YouTube, etc.)"
                value={currentLesson.video_url}
                onChangeText={(t) =>
                  setCurrentLesson({ ...currentLesson, video_url: t })
                }
              />
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: isDarkMode ? "#1e293b" : "#f8fafc",
                    color: colors.text,
                  },
                ]}
                placeholder="Duración (minutos)"
                keyboardType="number-pad"
                value={currentLesson.duration}
                onChangeText={(t) =>
                  setCurrentLesson({ ...currentLesson, duration: t })
                }
              />
              <TextInput
                style={[
                  styles.textArea,
                  {
                    backgroundColor: isDarkMode ? "#1e293b" : "#f8fafc",
                    color: colors.text,
                  },
                ]}
                placeholder="Descripción de la lección"
                multiline
                value={currentLesson.description}
                onChangeText={(t) =>
                  setCurrentLesson({ ...currentLesson, description: t })
                }
              />
              <View style={{ flexDirection: "row", gap: 12, marginTop: 20 }}>
                <TouchableOpacity style={{ flex: 1 }} onPress={cancelLesson}>
                  <Text style={{ color: colors.text, textAlign: "center" }}>
                    Cancelar
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.btn,
                    { backgroundColor: colors.primary, flex: 2 },
                  ]}
                  onPress={saveLesson}
                >
                  <Text style={styles.btnText}>Guardar Lección</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  section: { padding: 20 },
  sectionTitle: { fontSize: 18, fontWeight: "700", marginBottom: 12 },
  uploadBox: {
    height: 180,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#64748b",
    justifyContent: "center",
    alignItems: "center",
  },
  uploadText: { fontWeight: "600", marginTop: 8 },
  previewImage: { width: "100%", height: 200, borderRadius: 16 },
  changeBtn: {
    position: "absolute",
    bottom: 12,
    left: 12,
    backgroundColor: "rgba(0,0,0,0.7)",
    padding: 10,
    borderRadius: 8,
  },
  deleteBtn: {
    position: "absolute",
    top: 12,
    right: 12,
    backgroundColor: "#ef4444",
    padding: 8,
    borderRadius: 20,
  },
  form: { padding: 20 },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748b",
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  textArea: { height: 120, textAlignVertical: "top" },
  levelRow: { flexDirection: "row", gap: 12, flexWrap: "wrap" },
  levelBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  durationInput: { width: 80, textAlign: "center" },
  lessonCard: { padding: 16, borderRadius: 12, marginTop: 12 },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
  },
  fixedButtons: {
    position: "absolute",
    bottom: 20,
    left: 20,
    right: 20,
    flexDirection: "row",
    gap: 12,
  },
  btn: {
    padding: 18,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  btnText: { color: "#fff", fontWeight: "700" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: "90%",
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 20,
  },
  modalBtn: {
    backgroundColor: "#3b82f6",
    padding: 20,
    borderRadius: 16,
    alignItems: "center",
  },
});
