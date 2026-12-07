export const MEDIA_COPY = {
  errors: {
    unauthorized: "Tu sesión expiró. Vuelve a ingresar para subir archivos.",
    invalidKind: "Ese tipo de archivo no se puede subir.",
    imageType: "La imagen debe ser WebP, PNG o JPEG.",
    imageTooLarge: "La imagen pesa más de 3 MB, incluso después de reducirla.",
    audioType: "El audio debe ser un MP3.",
    audioTooLarge: "El audio pesa más de 2 MB.",
    audioDuration: "El fragmento debe durar entre 5 y 45 segundos.",
    emptyFile: "El archivo está vacío.",
    contentMismatch: "El contenido del archivo no coincide con su tipo.",
    quotaExceeded: "Se llenó el espacio para archivos. Borra trivias o archivos que ya no uses para subir más.",
    resizeFailed: "No pudimos procesar la imagen. Prueba con otra.",
    uploadFailed: "No pudimos subir el archivo. Inténtalo de nuevo.",
    notFound: "Ese archivo ya no existe.",
    deleteFailed: "No pudimos borrar el archivo. Inténtalo de nuevo.",
  },
} as const;
