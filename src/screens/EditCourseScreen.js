// src/screens/EditCourseScreen.js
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
  ActivityIndicator,
  Modal,
  Alert,
  TouchableWithoutFeedback,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import { useCourses } from "../context/CourseContext";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { supabase } from "../utils/supabase";
import * as FileSystem from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";
import { v4 as uuidv4 } from "uuid";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export default function EditCourseScreen({ route, navigation }) {
  const { courseId } = route.params;
  const { refreshCourses } = useCourses();
  const { user } = useAuth();
  const { colors, isDarkMode } = useTheme();

  const [course, setCourse] = useState(null);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("0");
  const [description, setDescription] = useState("");
  const [images, setImages] = useState([]);
  const [level, setLevel] = useState("principiante");
  const [durationHours, setDurationHours] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPicker, setShowPicker] = useState(false);

  useEffect(() => {
    loadCourse();
  }, [courseId]);

  const loadCourse = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("courses")
        .select("*")
        .eq("id", courseId)
        .eq("admin_id", user.id)
        .single();

      if (error) throw error;
      if (!data) {
        Alert.alert("Error", "Curso no encontrado o no tienes permiso");
        navigation.goBack();
        return;
      }

      setCourse(data);
      setTitle(data.title || "");
      setPrice(data.price?.toString() || "0");
      setDescription(data.description || "");
      setLevel(data.level || "principiante");
      const totalMin = Math.round((data.duration_hours || 0) * 60);
      setDurationHours(Math.floor(totalMin / 60).toString());
      setDurationMinutes((totalMin % 60).toString());

      if (data.thumbnail_url) {
        setImages([data.thumbnail_url]);
      }
    } catch (err) {
      console.error("Error cargando curso:", err);
      Alert.alert("Error", "No se pudo cargar el curso");
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handlePickerOption = async (type) => {
    setShowPicker(false);
    let result;
    if (type === "camera") {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permiso denegado", "Necesitamos acceso a la cámara");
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
        Alert.alert("Permiso denegado", "Necesitamos acceso a la galería");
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

  const uploadImage = async () => {
    if (images.length === 0) return course.thumbnail_url;

    const imageUri = images[0];
    if (imageUri === course.thumbnail_url) return imageUri;

    try {
      const base64 = await FileSystem.readAsStringAsync(imageUri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const fileName = `cursos/${user.id}/${courseId}/thumbnail_${uuidv4()}.jpg`;

      const { error } = await supabase.storage
        .from("course-media")
        .upload(fileName, decode(base64), { contentType: "image/jpeg" });

      if (error) throw error;

      const { data: urlData } = supabase.storage
        .from("course-media")
        .getPublicUrl(fileName);

      return urlData.publicUrl;
    } catch (error) {
      console.error("Error subiendo imagen:", error);
      Alert.alert("Error", "No se pudo subir la imagen");
      return course.thumbnail_url;
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert("Error", "El título es obligatorio");
      return;
    }

    const priceNum = parseFloat(price);
    if (isNaN(priceNum) || priceNum < 0) {
      Alert.alert("Error", "Precio inválido");
      return;
    }

    const totalDuration =
      (parseInt(durationHours) || 0) + (parseInt(durationMinutes) || 0) / 60;
    if (totalDuration <= 0) {
      Alert.alert("Error", "Duración inválida");
      return;
    }

    setIsSubmitting(true);

    try {
      const updates = {
        title: title.trim(),
        description: description.trim() || null,
        price: priceNum,
        level,
        duration_hours: totalDuration,
      };

      const newThumbnail = await uploadImage();
      if (newThumbnail) {
        updates.thumbnail_url = newThumbnail;
      }

      const { error } = await supabase
        .from("courses")
        .update(updates)
        .eq("id", courseId);

      if (error) throw error;

      await refreshCourses();
      Alert.alert("Éxito", "Curso actualizado correctamente");
      navigation.goBack();
    } catch (error) {
      console.error("Error actualizando curso:", error);
      Alert.alert("Error", "No se pudo actualizar el curso");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="arrow-left" size={28} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Editar Curso</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Portada */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Portada del Curso
          </Text>
          {images.length > 0 ? (
            <View style={styles.previewContainer}>
              <Image source={{ uri: images[0] }} style={styles.previewImage} />
              <TouchableOpacity
                style={styles.changeImageBtn}
                onPress={() => setShowPicker(true)}
              >
                <Icon name="image-edit" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.uploadBox}
              onPress={() => setShowPicker(true)}
            >
              <Icon name="image-plus" size={50} color={colors.primary} />
              <Text style={[styles.uploadText, { color: colors.text }]}>
                Cambiar portada
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Formulario */}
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
            value={title}
            onChangeText={setTitle}
            placeholder="Título del curso"
            placeholderTextColor="#94a3b8"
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
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
            placeholder="0.00 (0 = gratis)"
            placeholderTextColor="#94a3b8"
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

          <Text style={styles.label}>Descripción</Text>
          <TextInput
            style={[
              styles.textArea,
              {
                backgroundColor: isDarkMode ? "#1e293b" : "#f8fafc",
                color: colors.text,
              },
            ]}
            multiline
            numberOfLines={6}
            value={description}
            onChangeText={setDescription}
            placeholder="Describe tu curso..."
            placeholderTextColor="#94a3b8"
          />
        </View>

        {/* Botones */}
        <View style={styles.buttons}>
          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: colors.primary }]}
            onPress={handleSave}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveBtnText}>Guardar Cambios</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.cancelBtn, { borderColor: colors.border }]}
            onPress={() => navigation.goBack()}
          >
            <Text style={[styles.cancelBtnText, { color: colors.text }]}>
              Cancelar
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Modal selección de imagen */}
      <Modal visible={showPicker} transparent animationType="slide">
        <TouchableWithoutFeedback onPress={() => setShowPicker(false)}>
          <View style={styles.modalOverlay}>
            <View
              style={[styles.modalContent, { backgroundColor: colors.card }]}
            >
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Cambiar portada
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    paddingTop: 40,
    borderBottomWidth: 1,
  },
  title: { fontSize: 24, fontWeight: "bold", marginLeft: 20 },
  scrollContent: { padding: 20 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 18, fontWeight: "700", marginBottom: 12 },
  uploadBox: {
    height: 200,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#64748b",
    justifyContent: "center",
    alignItems: "center",
  },
  uploadText: { fontWeight: "600", marginTop: 8 },
  previewContainer: { position: "relative" },
  previewImage: { width: "100%", height: 200, borderRadius: 16 },
  changeImageBtn: {
    position: "absolute",
    bottom: 12,
    right: 12,
    backgroundColor: "rgba(0,0,0,0.7)",
    padding: 12,
    borderRadius: 50,
  },
  form: { marginBottom: 30 },
  label: {
    fontSize: 14,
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
  levelRow: {
    flexDirection: "row",
    gap: 12,
    flexWrap: "wrap",
    marginBottom: 16,
  },
  levelBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  durationInput: { width: 80, textAlign: "center" },
  buttons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
  },
  saveBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  saveBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  cancelBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
  },
  cancelBtnText: { fontWeight: "700", fontSize: 16 },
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
    flex: 1,
  },
});
