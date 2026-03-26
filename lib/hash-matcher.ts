import { File } from "expo-file-system/next";

// ⚠️ CAMBIÁ ESTA IP por la IP de tu PC (aparece al iniciar server.py)
const SERVER_URL = "http://192.168.1.12:5000";

export interface CardMatch {
  id: string;
  name: string;
  set: string;
  series: string;
  hp: string;
  types: string[];
  image: string;
  distance: number;
  distances: {
    ahash: number;
    phash: number;
    dhash: number;
  };
}

export interface MatchResult {
  best_match: CardMatch;
  all_matches: CardMatch[];
  confidence: "high" | "medium" | "low";
}

/**
 * Manda la imagen al servidor local para matching por hash.
 */
export async function matchCard(imageUri: string): Promise<MatchResult> {
  try {
    // 1. Convertir imagen a base64
    const file = new File(imageUri);
    const base64 = await file.base64();

    // 2. Mandar al servidor
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000); // 60 segundos

    const response = await fetch(`${SERVER_URL}/match`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: base64 }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || `Server error: ${response.status}`);
    }

    const result: MatchResult = await response.json();
    return result;
  } catch (error: any) {
    if (error.message?.includes("Network request failed")) {
      throw new Error(
        `No se pudo conectar al servidor.\nVerificá que server.py esté corriendo en tu PC\ny que la IP sea correcta: ${SERVER_URL}`,
      );
    }
    throw error;
  }
}

/**
 * Verifica si el servidor está disponible.
 */
export async function checkServer(): Promise<boolean> {
  try {
    const response = await fetch(`${SERVER_URL}/health`, { method: "GET" });
    return response.ok;
  } catch {
    return false;
  }
}
