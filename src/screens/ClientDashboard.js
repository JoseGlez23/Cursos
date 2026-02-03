import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  RefreshControl,
  Image,
  StatusBar,
  Dimensions,
  Animated,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { useCourses } from "../context/CourseContext";
import { useTheme } from "../context/ThemeContext";
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get("window");
const MENU_WIDTH = width * 0.80;

export default function ClientDashboard({ navigation }) {
  const { user, logout } = useAuth();
  const { courses, refreshCourses, loadAllCourses } = useCourses();
  const { colors, isDarkMode, toggleTheme } = useTheme();
  
  const [searchQuery, setSearchQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);

  const slideAnim = useRef(new Animated.Value(-MENU_WIDTH)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadAllCourses();
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try { await refreshCourses(); } catch (e) { console.error(e); }
    finally { setRefreshing(false); }
  }, [refreshCourses]);

  const toggleMenu = (open) => {
    if (open) {
      setMenuVisible(true);
      Animated.parallel([
        Animated.timing(slideAnim, { toValue: 0, duration: 350, useNativeDriver: true }),
        Animated.timing(fadeAnim, { toValue: 1, duration: 350, useNativeDriver: true })
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, { toValue: -MENU_WIDTH, duration: 300, useNativeDriver: true }),
        Animated.timing(fadeAnim, { toValue: 0, duration: 300, useNativeDriver: true })
      ]).start(() => setMenuVisible(false));
    }
  };

  // FUNCIONES DE NAVEGACIÓN
  const navigateTo = (routeName) => {
    toggleMenu(false); // Cerramos el menú antes de navegar
    navigation.navigate(routeName);
  };

  const filteredCourses = useMemo(() => {
    return (courses || []).filter(c => c.title?.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [courses, searchQuery]);

  return (
    <View style={[styles.mainContainer, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} translucent backgroundColor="transparent" />

      {/* MENÚ LATERAL */}
      {menuVisible && (
        <View style={styles.overlayContainer}>
          <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
            <Pressable style={{flex:1}} onPress={() => toggleMenu(false)} />
          </Animated.View>
          
          <Animated.View style={[styles.sideMenu, { backgroundColor: colors.card, transform: [{ translateX: slideAnim }] }]}>
            <LinearGradient colors={[colors.primary + '20', 'transparent']} style={styles.menuGradient} />
            
            <View style={styles.menuHeader}>
              <Image 
                source={{ uri: `https://ui-avatars.com/api/?name=${user?.name}&background=6366f1&color=fff&size=150` }} 
                style={styles.avatarImg} 
              />
              <Text style={[styles.userName, { color: colors.text }]}>{user?.name || 'User'}</Text>
              <Text style={[styles.userEmail, { color: colors.textSecondary }]}>{user?.email || 'estudiante@academy.com'}</Text>
            </View>

            <View style={styles.menuItems}>
              {/* BOTONES DEL MENÚ CONECTADOS */}
              <MenuLink 
                icon="view-dashboard-outline" 
                label="Explorar" 
                active 
                colors={colors} 
                onPress={() => toggleMenu(false)} 
              />
              <MenuLink 
                icon="play-circle-outline" 
                label="Mis Cursos" 
                colors={colors} 
                onPress={() => navigateTo("ClientEnrollments")} 
              />
              <MenuLink 
                icon="account-circle-outline" 
                label="Mi Perfil" 
                colors={colors} 
                onPress={() => navigateTo("ClientProfile")} 
              />
              
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              
              <View style={styles.themeToggleContainer}>
                <Text style={[styles.menuLabel, { color: colors.text }]}>{isDarkMode ? 'Modo Noche' : 'Modo Día'}</Text>
                <TouchableOpacity onPress={toggleTheme}>
                  <Icon name={isDarkMode ? "toggle-switch" : "toggle-switch-off"} size={50} color={isDarkMode ? colors.primary : "#ccc"} />
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
                <LinearGradient colors={['#FF5F6D', '#FFC371']} start={{x:0, y:0}} end={{x:1, y:0}} style={styles.logoutGradient}>
                  <Icon name="power" size={20} color="#FFF" />
                  <Text style={styles.logoutText}>Cerrar Sesión</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      )}

      <SafeAreaView style={{ flex: 1 }}>
        {/* NAVBAR */}
        <View style={[styles.navbar, { borderBottomColor: colors.border }]}>
          <TouchableOpacity style={styles.iconCircle} onPress={() => toggleMenu(true)}>
            <Icon name="segment" size={28} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.navTitle, { color: colors.text }]}>ACADEMY<Text style={{color: colors.primary}}>PRO</Text></Text>
          <TouchableOpacity onPress={() => navigation.navigate("ClientProfile")}>
            <Image 
              source={{ uri: `https://ui-avatars.com/api/?name=${user?.name}&background=6366f1&color=fff` }} 
              style={styles.navAvatar} 
            />
          </TouchableOpacity>
        </View>

        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
        >
          <View style={styles.heroSection}>
            <Text style={[styles.heyText, { color: colors.textSecondary }]}>Bienvenido de vuelta,</Text>
            <Text style={[styles.mainHeading, { color: colors.text }]}>¿Qué aprenderás hoy?</Text>
          </View>

          <View style={[styles.searchContainer, { backgroundColor: isDarkMode ? '#2A2A2A' : '#F0F2F5' }]}>
            <Icon name="magnify" size={22} color={colors.textSecondary} />
            <TextInput
              placeholder="Busca por título o categoría..."
              placeholderTextColor={colors.textSecondary}
              style={[styles.searchInput, { color: colors.text }]}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>

          <View style={styles.courseList}>
            {filteredCourses.length > 0 ? (
              filteredCourses.map((course, index) => (
                <TouchableOpacity 
                  key={course.id || index} 
                  style={[styles.courseCard, { backgroundColor: colors.card }]}
                  onPress={() => navigation.navigate("CourseDetail", { courseId: course.id })}
                >
                  <View style={styles.cardLayout}>
                    <View style={styles.imageWrapper}>
                      <LinearGradient colors={[colors.primary, '#6366f1']} style={styles.imageCircle}>
                        <Image source={{ uri: course.thumbnail_url }} style={styles.courseImg} />
                      </LinearGradient>
                      <View style={styles.floatingBadge}><Text style={styles.badgeTxt}>{index + 1}</Text></View>
                    </View>
                    <View style={styles.cardInfo}>
                      <Text style={[styles.courseTag, { color: colors.primary }]}>PREMIUM</Text>
                      <Text style={[styles.courseTitle, { color: colors.text }]} numberOfLines={1}>{course.title.toUpperCase()}</Text>
                      <Text style={[styles.courseSub, { color: colors.textSecondary }]} numberOfLines={2}>Contenido de alta calidad.</Text>
                    </View>
                    <Icon name="chevron-right" size={24} color={colors.border} />
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Icon name="book-search-outline" size={100} color={colors.border} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>No hay resultados</Text>
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

// Subcomponente MenuLink (Mantiene el diseño intacto)
const MenuLink = ({ icon, label, active, colors, onPress }) => (
  <TouchableOpacity 
    style={[styles.menuLink, active && { backgroundColor: colors.primary + '15', borderRadius: 12 }]} 
    onPress={onPress}
  >
    <Icon name={icon} size={24} color={active ? colors.primary : colors.text} />
    <Text style={[styles.menuLinkLabel, { color: active ? colors.primary : colors.text, fontWeight: active ? '700' : '500' }]}>
      {label}
    </Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  mainContainer: { flex: 1 },
  navbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, height: 70, borderBottomWidth: 0.5 },
  navTitle: { fontSize: 20, fontWeight: '900', letterSpacing: 1 },
  iconCircle: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  navAvatar: { width: 35, height: 35, borderRadius: 17.5, borderWidth: 1.5, borderColor: '#6366f1' },
  scrollContent: { padding: 20, paddingBottom: 100 },
  heroSection: { marginBottom: 25 },
  heyText: { fontSize: 16, fontWeight: '500' },
  mainHeading: { fontSize: 30, fontWeight: 'bold', marginTop: 5 },
  searchContainer: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, borderRadius: 15, height: 55, marginBottom: 30 },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 16 },
  courseList: { gap: 20 },
  courseCard: { borderRadius: 24, padding: 15, elevation: 4 },
  cardLayout: { flexDirection: 'row', alignItems: 'center' },
  imageWrapper: { position: 'relative' },
  imageCircle: { width: 75, height: 75, borderRadius: 37.5, padding: 3, justifyContent: 'center', alignItems: 'center' },
  courseImg: { width: '100%', height: '100%', borderRadius: 37.5, backgroundColor: '#FFF' },
  floatingBadge: { position: 'absolute', top: -5, left: -5, backgroundColor: '#000', borderRadius: 10, width: 22, height: 22, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#FFF' },
  badgeTxt: { color: '#FFF', fontSize: 10, fontWeight: 'bold' },
  cardInfo: { flex: 1, marginLeft: 15 },
  courseTag: { fontSize: 10, fontWeight: 'bold', marginBottom: 2 },
  courseTitle: { fontSize: 17, fontWeight: 'bold' },
  courseSub: { fontSize: 13, marginTop: 4 },
  overlayContainer: { ...StyleSheet.absoluteFillObject, zIndex: 2000, flexDirection: 'row' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.7)' },
  sideMenu: { width: MENU_WIDTH, height: '100%', padding: 25, paddingTop: 60 },
  menuGradient: { ...StyleSheet.absoluteFillObject, height: 300 },
  menuHeader: { alignItems: 'center', marginBottom: 40 },
  avatarImg: { width: 90, height: 90, borderRadius: 45, borderWidth: 3, borderColor: '#6366f1', marginBottom: 15 },
  userName: { fontSize: 22, fontWeight: 'bold' },
  userEmail: { fontSize: 13 },
  menuItems: { flex: 1 },
  menuLink: { flexDirection: 'row', alignItems: 'center', padding: 15, marginBottom: 5 },
  menuLinkLabel: { marginLeft: 15, fontSize: 16 },
  divider: { height: 1, marginVertical: 20, opacity: 0.5 },
  themeToggleContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 15 },
  logoutBtn: { marginTop: 'auto', marginBottom: 20 },
  logoutGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 15, borderRadius: 15, gap: 10 },
  logoutText: { color: '#FFF', fontWeight: 'bold', fontSize: 16 },
  emptyState: { alignItems: 'center', marginTop: 60 },
  emptyTitle: { fontSize: 20, fontWeight: 'bold', marginTop: 10 },
});