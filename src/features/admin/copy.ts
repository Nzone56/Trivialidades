export const ADMIN_COPY = {
  signIn: {
    metaTitle: "Ingresar · Trivialidades",
    title: "Panel de trivias",
    lead: "Ingresa con tu cuenta de administrador.",
    emailLabel: "Correo",
    passwordLabel: "Contraseña",
    submit: "Ingresar",
    submitting: "Ingresando…",
    emailInvalid: "Escribe un correo válido.",
    passwordRequired: "Escribe tu contraseña.",
    // One message for every failure: wrong email, wrong password, not an admin, throttled or server error.
    genericError: "No pudimos iniciar sesión. Revisa tus datos o inténtalo más tarde.",
    // Local development only (`isDevSignInEnabled`).
    devSubmit: "Entrar como admin (dev)",
    devError: "No se pudo entrar. Revisa ADMIN_EMAIL y ADMIN_PASSWORD en .env.local y corre npm run db:seed-admin.",
  },
  brand: "Trivialidades",
  panel: {
    metaTitle: "Panel · Trivialidades",
    title: "Tus trivias",
    greeting: (name: string) => `Hola, ${name}.`,
    signOut: "Cerrar sesión",
    signingOut: "Cerrando sesión…",
    loading: "Cargando el panel…",
  },
} as const;
