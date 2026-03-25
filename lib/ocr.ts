import { File } from "expo-file-system/next";

// ⚠️ Reemplazá con tu API key de https://ocr.space/ocrapi/freekey
const OCR_API_KEY = "K85751002988957";

/**
 * Ejecuta OCR usando OCR.space (gratis, 500 req/día).
 * Manda la imagen como base64 y devuelve el texto detectado.
 */
export async function recognizeText(imageUri: string): Promise<string> {
  try {
    // 1. Convertir imagen a base64 usando la nueva API de Expo 54
    const file = new File(imageUri);
    const base64 = await file.base64();

    // 2. Crear form data para la API
    const formData = new FormData();
    formData.append("base64Image", `data:image/png;base64,${base64}`);
    formData.append("language", "eng");
    formData.append("isOverlayRequired", "false");
    formData.append("OCREngine", "2"); // Engine 2 es mejor para texto grande/claro
    formData.append("scale", "true");

    // 3. Llamar a OCR.space API
    const response = await fetch("https://api.ocr.space/parse/image", {
      method: "POST",
      headers: {
        apikey: OCR_API_KEY,
      },
      body: formData,
    });

    const data = await response.json();

    if (data.IsErroredOnProcessing) {
      throw new Error(data.ErrorMessage?.[0] || "Error en OCR");
    }

    const text = data.ParsedResults?.[0]?.ParsedText || "";
    console.log("OCR.space resultado:", text);
    return text.trim();
  } catch (error: any) {
    console.error("OCR.space Error:", error);
    throw new Error("No se pudo leer el texto: " + error.message);
  }
}
