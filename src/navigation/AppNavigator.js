import React from "react";
import { createStackNavigator } from "@react-navigation/stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import { View, ActivityIndicator } from "react-native";

// IMPORTS DE PANTALLAS
import AuthScreen from "../screens/AuthScreen";
import ClientDashboard from "../screens/ClientDashboard";
import AdminDashboard from "../screens/AdminDashboard";
import CourseDetailScreen from "../screens/CourseDetailScreen";
import EnrollmentHistoryScreen from "../screens/EnrollmentHistoryScreen";
import PaymentScreen from "../screens/PaymentScreen";
import ProfileScreen from "../screens/ProfileScreen";
import AddCourseScreen from "../screens/AddCourseScreen";
import AdminCoursesScreen from "../screens/AdminCoursesScreen";
import AdminEnrollments from "../screens/AdminEnrollments";
import CourseViewScreen from "../screens/CourseViewScreen";
import EditCourseScreen from "../screens/EditCourseScreen";

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

// --- TABS PARA ADMINISTRADOR ---
function AdminTabs() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          let iconName;
          if (route.name === "AdminHome") iconName = "view-dashboard";
          else if (route.name === "AdminEnrollments")
            iconName = "account-group";
          else if (route.name === "AdminCourses") iconName = "book-multiple";
          else if (route.name === "AdminProfile") iconName = "account-cog";
          return <Icon name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
          paddingTop: 8,
        },
        headerShown: false,
      })}
      initialRouteName="AdminHome"
    >
      <Tab.Screen
        name="AdminHome"
        component={AdminDashboard}
        options={{ title: "Panel" }}
      />
      <Tab.Screen
        name="AdminCourses"
        component={AdminCoursesScreen}
        options={{ title: "Cursos" }}
      />
      <Tab.Screen
        name="AdminEnrollments"
        component={AdminEnrollments}
        options={{ title: "Inscripciones" }}
      />
      <Tab.Screen
        name="AdminProfile"
        component={ProfileScreen}
        options={{ title: "Perfil" }}
      />
    </Tab.Navigator>
  );
}

// --- NAVEGADOR PRINCIPAL ---
export default function AppNavigator() {
  const { user, loading } = useAuth();
  const { colors } = useTheme();

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!user) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Auth" component={AuthScreen} />
      </Stack.Navigator>
    );
  }

  // Separamos flujos por rol
  if (user.role === "admin") {
    return (
      <Stack.Navigator
        initialRouteName="AdminTabs"
        screenOptions={{
          headerShown: false,
          cardStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="AdminTabs" component={AdminTabs} />
        <Stack.Screen
          name="AddCourse"
          component={AddCourseScreen}
          options={{ headerShown: true, title: "AGREGAR CURSO" }}
        />
        <Stack.Screen
          name="EditCourse"
          component={EditCourseScreen}
          options={{ headerShown: true, title: "Editar Curso" }}
        />
        {/* Agrega aquí otras pantallas exclusivas de admin si las tienes */}
      </Stack.Navigator>
    );
  }

  // Solo clientes
  return (
    <Stack.Navigator
      initialRouteName="ClientHome"
      screenOptions={{
        headerShown: false,
        cardStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="ClientHome" component={ClientDashboard} />
      <Stack.Screen
        name="CourseDetail"
        component={CourseDetailScreen}
        options={{ headerShown: true, title: "DETALLES" }}
      />
      <Stack.Screen
        name="Payment"
        component={PaymentScreen}
        options={{ headerShown: true, title: "PAGO" }}
      />
      <Stack.Screen
        name="CourseView"
        component={CourseViewScreen}
        options={{ headerShown: true, title: "MI CURSO" }}
      />
      <Stack.Screen
        name="ClientEnrollments"
        component={EnrollmentHistoryScreen}
        options={{ headerShown: true, title: "MIS CURSOS" }}
      />
      <Stack.Screen
        name="ClientProfile"
        component={ProfileScreen}
        options={{ headerShown: true, title: "PERFIL" }}
      />
    </Stack.Navigator>
  );
}
