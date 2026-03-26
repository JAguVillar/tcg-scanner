import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImageManipulator from "expo-image-manipulator";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { checkServer, matchCard, MatchResult } from "../lib/hash-matcher";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const TYPE_COLORS: Record<string, string> = {
  fire: "#F08030",
  water: "#6890F0",
  grass: "#78C850",
  electric: "#F8D030",
  psychic: "#F85888",
  ice: "#98D8D8",
  dragon: "#7038F8",
  dark: "#705848",
  fairy: "#EE99AC",
  fighting: "#C03028",
  poison: "#A040A0",
  ground: "#E0C068",
  flying: "#A890F0",
  bug: "#A8B820",
  rock: "#B8A038",
  ghost: "#705898",
  steel: "#B8B8D0",
  normal: "#A8A878",
  colorless: "#A8A878",
};

const CONFIDENCE_CONFIG = {
  high: { icon: "🎯", label: "Match exacto", color: "#4CAF50" },
  medium: { icon: "🔍", label: "Match probable", color: "#FF9800" },
  low: { icon: "❓", label: "Match incierto", color: "#f44336" },
};

export default function ScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [serverOk, setServerOk] = useState<boolean | null>(null);
  const cameraRef = useRef<CameraView>(null);

  // Verificar servidor al iniciar
  useEffect(() => {
    checkServer().then(setServerOk);
  }, []);

  const takePicture = useCallback(async () => {
    if (!cameraRef.current || scanning) return;

    setScanning(true);
    setResult(null);
    setError(null);

    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
      if (!photo) throw new Error("No se pudo capturar la foto");

      // Optimizar para enviar al servidor
      const optimized = await ImageManipulator.manipulateAsync(
        photo.uri,
        [
          {
            crop: {
              originX: Math.round(photo.width * 0.2),
              originY: Math.round(photo.height * 0.25),
              width: Math.round(photo.width * 0.6),
              height: Math.round(photo.height * 0.45),
            },
          },
          { resize: { width: 600 } },
        ],
        { format: ImageManipulator.SaveFormat.JPEG, compress: 0.8 },
      );

      setCapturedImage(optimized.uri);

      // Enviar al servidor para matching
      const matchResult = await matchCard(optimized.uri);
      setResult(matchResult);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setScanning(false);
    }
  }, [scanning]);

  const resetScan = () => {
    setResult(null);
    setError(null);
    setCapturedImage(null);
  };

  const getTypeColor = (types: string[]): string => {
    const first = types[0]?.toLowerCase();
    return TYPE_COLORS[first] || "#e94560";
  };

  // ─── Permisos ───
  if (!permission) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#e94560" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <View style={styles.permissionCard}>
          <Text style={styles.permissionIcon}>📸</Text>
          <Text style={styles.permissionTitle}>Acceso a Cámara</Text>
          <Text style={styles.permissionText}>
            Necesitamos tu cámara para escanear las cartas de Pokémon
          </Text>
          <TouchableOpacity style={styles.btn} onPress={requestPermission}>
            <Text style={styles.btnText}>Permitir Cámara</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ─── Resultado ───
  if (result || error) {
    const best = result?.best_match;
    const conf = result ? CONFIDENCE_CONFIG[result.confidence] : null;
    const accent = best ? getTypeColor(best.types) : "#e94560";

    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.resultContainer}
      >
        {/* Preview */}
        {capturedImage && (
          <Image source={{ uri: capturedImage }} style={styles.previewImage} />
        )}

        {error ? (
          <View style={styles.card}>
            <Text style={styles.cardIcon}>⚠️</Text>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : best && conf ? (
          <>
            {/* Confianza */}
            <View
              style={[
                styles.confBadge,
                {
                  backgroundColor: conf.color + "20",
                  borderColor: conf.color + "60",
                },
              ]}
            >
              <Text style={{ fontSize: 18 }}>{conf.icon}</Text>
              <Text style={[styles.confText, { color: conf.color }]}>
                {conf.label}
              </Text>
              <Text style={styles.confDist}>Distancia: {best.distance}</Text>
            </View>

            {/* Carta principal */}
            <View style={[styles.card, { borderColor: accent + "40" }]}>
              {/* Imagen de referencia de la carta */}
              <Image source={{ uri: best.image }} style={styles.cardRefImage} />

              <Text style={[styles.pokemonName, { color: accent }]}>
                {best.name}
              </Text>
              <Text style={styles.setName}>{best.set}</Text>
              <Text style={styles.seriesName}>{best.series}</Text>

              <View style={styles.row}>
                <Text style={styles.hp}>{best.hp} HP</Text>
                <View style={styles.typesRow}>
                  {best.types.map((t, i) => (
                    <View
                      key={i}
                      style={[
                        styles.typeBadge,
                        {
                          backgroundColor:
                            TYPE_COLORS[t.toLowerCase()] || "#888",
                        },
                      ]}
                    >
                      <Text style={styles.typeText}>{t}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <Text style={styles.cardId}>ID: {best.id}</Text>
            </View>

            {/* Otros matches */}
            {result!.all_matches.length > 1 && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Otros posibles matches</Text>
                {result!.all_matches.slice(1).map((m, i) => (
                  <View key={i} style={styles.altMatch}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.altName}>{m.name}</Text>
                      <Text style={styles.altSet}>
                        {m.set} · {m.series}
                      </Text>
                    </View>
                    <Text style={styles.altDist}>{m.distance}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        ) : null}

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: accent }]}
          onPress={resetScan}
        >
          <Text style={styles.btnText}>Escanear otra carta</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  // ─── Cámara ───
  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={styles.camera} facing="back">
        <View style={styles.overlay}>
          <Text style={styles.title}>Pokémon Scanner</Text>
          <Text style={styles.subtitle}>Apuntá la carta completa</Text>

          {/* Estado del servidor */}
          <View
            style={[
              styles.serverBadge,
              {
                backgroundColor:
                  serverOk === null ? "#666" : serverOk ? "#4CAF50" : "#f44336",
              },
            ]}
          >
            <Text style={styles.serverText}>
              {serverOk === null
                ? "⏳ Conectando..."
                : serverOk
                  ? "🟢 Servidor OK"
                  : "🔴 Sin servidor"}
            </Text>
          </View>
        </View>

        {/* Marco guía */}
        <View style={styles.guideFrame}>
          <View style={[styles.corner, styles.topLeft]} />
          <View style={[styles.corner, styles.topRight]} />
          <View style={[styles.corner, styles.bottomLeft]} />
          <View style={[styles.corner, styles.bottomRight]} />
        </View>

        <View style={styles.controls}>
          {scanning ? (
            <View style={styles.scanningBox}>
              <ActivityIndicator size="large" color="#fff" />
              <Text style={styles.scanningText}>Comparando hashes...</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.captureBtn, !serverOk && { opacity: 0.4 }]}
              onPress={takePicture}
              disabled={!serverOk}
            >
              <View style={styles.captureBtnInner} />
            </TouchableOpacity>
          )}
        </View>
      </CameraView>
    </View>
  );
}

// ─── Estilos ───
const FRAME_W = SCREEN_WIDTH * 0.78;
const C = 30;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#1a1a2e" },
  camera: { flex: 1 },

  overlay: { paddingTop: 70, alignItems: "center" },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#fff",
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  subtitle: { fontSize: 15, color: "rgba(255,255,255,0.7)", marginTop: 6 },

  serverBadge: {
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  serverText: { color: "#fff", fontSize: 12, fontWeight: "600" },

  guideFrame: {
    position: "absolute",
    top: "22%",
    left: (SCREEN_WIDTH - FRAME_W) / 2,
    width: FRAME_W,
    height: FRAME_W * 1.4,
  },
  corner: { position: "absolute", width: C, height: C },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderColor: "#e94560",
    borderTopLeftRadius: 8,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderColor: "#e94560",
    borderTopRightRadius: 8,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderColor: "#e94560",
    borderBottomLeftRadius: 8,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderColor: "#e94560",
    borderBottomRightRadius: 8,
  },

  controls: {
    position: "absolute",
    bottom: 50,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  captureBtn: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(233,69,96,0.3)",
    borderWidth: 4,
    borderColor: "#e94560",
    justifyContent: "center",
    alignItems: "center",
  },
  captureBtnInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#e94560",
  },
  scanningBox: { alignItems: "center", gap: 10 },
  scanningText: { color: "#fff", fontSize: 16, fontWeight: "600" },

  // Resultado
  resultContainer: {
    padding: 16,
    paddingTop: 60,
    paddingBottom: 40,
    alignItems: "center",
  },
  previewImage: {
    width: SCREEN_WIDTH * 0.45,
    height: SCREEN_WIDTH * 0.63,
    borderRadius: 12,
    marginBottom: 16,
    resizeMode: "contain",
  },

  confBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 12,
    width: "100%",
    justifyContent: "center",
  },
  confText: { fontSize: 15, fontWeight: "700" },
  confDist: { fontSize: 12, color: "rgba(255,255,255,0.5)" },

  card: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 16,
    padding: 20,
    width: "100%",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
  },
  cardRefImage: {
    width: 120,
    height: 168,
    borderRadius: 8,
    marginBottom: 12,
    resizeMode: "contain",
  },
  cardIcon: { fontSize: 40, marginBottom: 8 },
  pokemonName: {
    fontSize: 28,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 4,
  },
  setName: { fontSize: 16, color: "#fff", fontWeight: "600" },
  seriesName: {
    fontSize: 13,
    color: "rgba(255,255,255,0.5)",
    marginBottom: 12,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 },
  hp: { fontSize: 18, fontWeight: "700", color: "#fff" },
  typesRow: { flexDirection: "row", gap: 6 },
  typeBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16 },
  typeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  cardId: { fontSize: 12, color: "rgba(255,255,255,0.3)", marginTop: 8 },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#fff",
    marginBottom: 12,
    alignSelf: "flex-start",
  },
  altMatch: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.06)",
  },
  altName: { fontSize: 14, color: "#fff", fontWeight: "600" },
  altSet: { fontSize: 12, color: "rgba(255,255,255,0.5)" },
  altDist: { fontSize: 14, color: "rgba(255,255,255,0.4)", fontWeight: "600" },

  errorText: { fontSize: 16, color: "#ff6b6b", textAlign: "center" },

  btn: {
    marginTop: 12,
    backgroundColor: "#e94560",
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 30,
  },
  btnText: { color: "#fff", fontSize: 17, fontWeight: "700" },

  permissionCard: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 20,
    padding: 32,
    margin: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  permissionIcon: { fontSize: 50, marginBottom: 16 },
  permissionTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#fff",
    marginBottom: 10,
  },
  permissionText: {
    fontSize: 15,
    color: "rgba(255,255,255,0.6)",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 22,
  },
});
