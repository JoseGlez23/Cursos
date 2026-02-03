// src/context/CourseContext.js  ← renombra el archivo si no lo has hecho
import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { supabase } from "../utils/supabase";
import { useAuth } from "./AuthContext";
import { getCategoryId, loadCategories } from "../utils/categoryUtils";
import * as FileSystem from 'expo-file-system';
import { decode } from 'base64-arraybuffer';
import { v4 as uuidv4 } from 'uuid';

const CourseContext = createContext();

export const CourseProvider = ({ children }) => {
  const { user } = useAuth();

  const [allCourses, setAllCourses] = useState([]);
  const [adminCourses, setAdminCourses] = useState([]); // antes providerProducts

  const [loadingAll, setLoadingAll] = useState(true);
  const [loadingAdmin, setLoadingAdmin] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const initCategories = async () => {
      try {
        await loadCategories();
      } catch (error) {
        console.error("Error inicializando categorías:", error);
      }
    };
    initCategories();
  }, []);

  useEffect(() => {
    if (!user) {
      setAllCourses([]);
      setAdminCourses([]);
      return;
    }

    if (user.role === "admin") {
      loadAdminCourses(user.id);
    } else {
      loadAllCourses();
    }
  }, [user?.id, user?.role]);

  const uploadImageToSupabase = async (imageUri, courseId) => {
    try {
      const base64 = await FileSystem.readAsStringAsync(imageUri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const fileName = `course_${courseId}_${uuidv4()}.jpg`;
      const filePath = `course-thumbnails/${fileName}`;

      const { data, error: uploadError } = await supabase.storage
        .from('course-media')
        .upload(filePath, decode(base64), {
          contentType: 'image/jpeg',
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('course-media')
        .getPublicUrl(filePath);

      return urlData.publicUrl;
    } catch (error) {
      console.error('Error subiendo imagen:', error);
      throw error;
    }
  };

  const formatCourseFromSupabase = (course) => {
    if (!course) return null;

    return {
      id: course.id,
      admin_id: course.admin_id,
      title: course.title,
      subtitle: course.subtitle || "",
      description: course.description || "",
      what_will_learn: course.what_will_learn || "",
      price: parseFloat(course.price) || 0,
      discount_price: course.discount_price ? parseFloat(course.discount_price) : null,
      thumbnail_url: course.thumbnail_url || course.images?.[0] || null,
      cover_url: course.cover_url || null,
      trailer_url: course.trailer_url || null,
      lessons: course.lessons || [], // jsonb array
      level: course.level || "todos",
      duration_hours: course.duration_hours || 0,
      language: course.language || "Español",
      is_published: course.is_published || false,
      published_at: course.published_at,
      created_at: course.created_at,
      updated_at: course.updated_at,
      category: course.category?.description || course.category?.name || "Sin categoría",
      categoryId: course.category_id,
      adminName: course.admin?.name || "Admin",
    };
  };

  const formatCourseToSupabase = (course) => {
    return {
      admin_id: course.admin_id || user?.id,
      title: course.title?.trim(),
      subtitle: course.subtitle?.trim() || null,
      description: course.description?.trim() || null,
      what_will_learn: course.what_will_learn?.trim() || null,
      price: parseFloat(course.price) || 0,
      discount_price: course.discount_price ? parseFloat(course.discount_price) : null,
      thumbnail_url: course.thumbnail_url || null,
      cover_url: course.cover_url || null,
      trailer_url: course.trailer_url || null,
      lessons: course.lessons || [], // jsonb
      level: course.level || "todos",
      duration_hours: parseFloat(course.duration_hours) || 0,
      language: course.language || "Español",
      is_published: course.is_published || false,
      published_at: course.is_published ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
      category_id: course.categoryId || null,
    };
  };

  const loadAllCourses = useCallback(async () => {
    try {
      setLoadingAll(true);
      const { data, error } = await supabase
        .from("courses")
        .select(`
          *,
          admin:users(id, name, email),
          category:categories(id, name, description)
        `)
        .eq("is_published", true)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const formatted = (data || []).map(formatCourseFromSupabase);
      setAllCourses(formatted);
      return formatted;
    } catch (err) {
      console.error("Error cargando cursos públicos:", err);
      setAllCourses([]);
      return [];
    } finally {
      setLoadingAll(false);
    }
  }, []);

  const loadAdminCourses = useCallback(async (adminId) => {
    if (!adminId) return;

    try {
      setLoadingAdmin(true);
      const { data, error } = await supabase
        .from("courses")
        .select(`
          *,
          admin:users(id, name, email),
          category:categories(id, name, description)
        `)
        .eq("admin_id", adminId)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const formatted = (data || []).map(formatCourseFromSupabase);
      setAdminCourses(formatted);
      return formatted;
    } catch (err) {
      console.error("Error cargando cursos del admin:", err);
      setAdminCourses([]);
      return [];
    } finally {
      setLoadingAdmin(false);
    }
  }, []);

  const addCourse = async (courseData) => {
    try {
      const dataToInsert = formatCourseToSupabase(courseData);

      const { data, error } = await supabase
        .from("courses")
        .insert([dataToInsert])
        .select()
        .single();

      if (error) throw error;

      const newCourse = formatCourseFromSupabase(data);

      if (user?.role === "admin") {
        setAdminCourses(prev => [newCourse, ...prev]);
      }

      return { success: true, course: newCourse };
    } catch (err) {
      console.error("Error creando curso:", err);
      return { success: false, error: err.message };
    }
  };

  const updateCourse = async (updatedCourse) => {
    try {
      const dataToUpdate = formatCourseToSupabase(updatedCourse);

      const { data, error } = await supabase
        .from("courses")
        .update(dataToUpdate)
        .eq("id", updatedCourse.id)
        .select()
        .single();

      if (error) throw error;

      const formatted = formatCourseFromSupabase(data);

      if (user?.role === "admin") {
        setAdminCourses(prev =>
          prev.map(c => c.id === formatted.id ? formatted : c)
        );
      }

      return { success: true, course: formatted };
    } catch (err) {
      console.error("Error actualizando curso:", err);
      return { success: false, error: err.message };
    }
  };

  const deleteCourse = async (courseId) => {
    try {
      const { error } = await supabase
        .from("courses")
        .delete()
        .eq("id", courseId);

      if (error) throw error;

      if (user?.role === "admin") {
        setAdminCourses(prev => prev.filter(c => c.id !== courseId));
      }

      return { success: true };
    } catch (err) {
      console.error("Error eliminando curso:", err);
      return { success: false, error: err.message };
    }
  };

  const refreshCourses = async () => {
    if (user?.role === "admin" && user?.id) {
      return await loadAdminCourses(user.id);
    } else {
      return await loadAllCourses();
    }
  };

  const value = {
    courses: allCourses,
    loading: loadingAll,

    myCourses: user?.role === "admin" ? adminCourses : [],
    adminLoading: loadingAdmin,

    addCourse,
    updateCourse,
    deleteCourse,
    refreshCourses,

    loadAllCourses,
    loadAdminCourses,

    error,
  };

  return (
    <CourseContext.Provider value={value}>{children}</CourseContext.Provider>
  );
};

export const useCourses = () => {
  const context = useContext(CourseContext);
  if (!context) throw new Error("useCourses debe usarse dentro de CourseProvider");
  return context;
};