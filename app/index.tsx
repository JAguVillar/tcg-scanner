import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImageManipulator from "expo-image-manipulator";
import { useCallback, useRef, useState } from "react";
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
import { recognizeText } from "../lib/ocr";
import {
  formatGeneration,
  getPokemonInfo,
  PokemonInfo,
} from "../lib/pokeapi";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// ─── Lista de Pokémon para matching ───
const KNOWN_POKEMON = [
  "Bulbasaur",
  "Ivysaur",
  "Venusaur",
  "Charmander",
  "Charmeleon",
  "Charizard",
  "Squirtle",
  "Wartortle",
  "Blastoise",
  "Caterpie",
  "Metapod",
  "Butterfree",
  "Weedle",
  "Kakuna",
  "Beedrill",
  "Pidgey",
  "Pidgeotto",
  "Pidgeot",
  "Rattata",
  "Raticate",
  "Spearow",
  "Fearow",
  "Ekans",
  "Arbok",
  "Pikachu",
  "Raichu",
  "Sandshrew",
  "Sandslash",
  "Nidoran",
  "Nidorina",
  "Nidoqueen",
  "Nidorino",
  "Nidoking",
  "Clefairy",
  "Clefable",
  "Vulpix",
  "Ninetales",
  "Jigglypuff",
  "Wigglytuff",
  "Zubat",
  "Golbat",
  "Oddish",
  "Gloom",
  "Vileplume",
  "Paras",
  "Parasect",
  "Venonat",
  "Venomoth",
  "Diglett",
  "Dugtrio",
  "Meowth",
  "Persian",
  "Psyduck",
  "Golduck",
  "Mankey",
  "Primeape",
  "Growlithe",
  "Arcanine",
  "Poliwag",
  "Poliwhirl",
  "Poliwrath",
  "Abra",
  "Kadabra",
  "Alakazam",
  "Machop",
  "Machoke",
  "Machamp",
  "Bellsprout",
  "Weepinbell",
  "Victreebel",
  "Tentacool",
  "Tentacruel",
  "Geodude",
  "Graveler",
  "Golem",
  "Ponyta",
  "Rapidash",
  "Slowpoke",
  "Slowbro",
  "Magnemite",
  "Magneton",
  "Farfetchd",
  "Doduo",
  "Dodrio",
  "Seel",
  "Dewgong",
  "Grimer",
  "Muk",
  "Shellder",
  "Cloyster",
  "Gastly",
  "Haunter",
  "Gengar",
  "Onix",
  "Drowzee",
  "Hypno",
  "Krabby",
  "Kingler",
  "Voltorb",
  "Electrode",
  "Exeggcute",
  "Exeggutor",
  "Cubone",
  "Marowak",
  "Hitmonlee",
  "Hitmonchan",
  "Lickitung",
  "Koffing",
  "Weezing",
  "Rhyhorn",
  "Rhydon",
  "Chansey",
  "Tangela",
  "Kangaskhan",
  "Horsea",
  "Seadra",
  "Goldeen",
  "Seaking",
  "Staryu",
  "Starmie",
  "Mr. Mime",
  "Scyther",
  "Jynx",
  "Electabuzz",
  "Magmar",
  "Pinsir",
  "Tauros",
  "Magikarp",
  "Gyarados",
  "Lapras",
  "Ditto",
  "Eevee",
  "Vaporeon",
  "Jolteon",
  "Flareon",
  "Porygon",
  "Omanyte",
  "Omastar",
  "Kabuto",
  "Kabutops",
  "Aerodactyl",
  "Snorlax",
  "Articuno",
  "Zapdos",
  "Moltres",
  "Dratini",
  "Dragonair",
  "Dragonite",
  "Mewtwo",
  "Mew",
  "Chikorita",
  "Cyndaquil",
  "Totodile",
  "Togepi",
  "Lugia",
  "Ho-Oh",
  "Celebi",
  "Treecko",
  "Torchic",
  "Mudkip",
  "Gardevoir",
  "Rayquaza",
  "Lucario",
  "Garchomp",
  "Greninja",
  "Sylveon",
  "Mimikyu",
  "Espeon",
  "Umbreon",
  "Leafeon",
  "Glaceon",
  "Tyranitar",
  "Salamence",
  "Metagross",
  "Dialga",
  "Palkia",
  "Giratina",
  "Darkrai",
  "Arceus",
  "Zoroark",
  "Hydreigon",
  "Reshiram",
  "Zekrom",
  "Kyurem",
  "Xerneas",
  "Yveltal",
  "Zygarde",
  "Decidueye",
  "Incineroar",
  "Primarina",
  "Solgaleo",
  "Lunala",
  "Necrozma",
  "Zacian",
  "Zamazenta",
  "Eternatus",
  "Calyrex",
  "Koraidon",
  "Miraidon",
];

type ScanStep = "name" | "number" | "done";

interface ScanResult {
  nameText: string;
  numberText: string;
  pokemonName: string | null;
  cardNumber: string | null;
  pokemonInfo: PokemonInfo | null;
  error?: string;
}

export default function ScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [scanStep, setScanStep] = useState<ScanStep>("name");
  const [result, setResult] = useState<ScanResult | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [tempNameData, setTempNameData] = useState<{
    text: string;
    name: string | null;
    info: PokemonInfo | null;
  } | null>(null);
  const cameraRef = useRef<CameraView>(null);

  const takePicture = useCallback(async () => {
    if (!cameraRef.current || scanning) return;

    setScanning(true);

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
      });

      if (!photo) throw new Error("No se pudo capturar la foto");


      // Zona de escaneo: rectángulo central (40% ancho, 15% alto, centrado)
      const scanZoneWidth = 0.7;
      const scanZoneHeight = 0.12;
      const scanZoneLeft = (1 - scanZoneWidth) / 2;
      const scanZoneTop = (1 - scanZoneHeight) / 2;

      const cropped = await ImageManipulator.manipulateAsync(
        photo.uri,
        [
          {
            crop: {
              originX: Math.round(photo.width * scanZoneLeft),
              originY: Math.round(photo.height * scanZoneTop),
              width: Math.round(photo.width * scanZoneWidth),
              height: Math.round(photo.height * scanZoneHeight),
            },
          },
          { resize: { width: 600 } },
        ],
        { format: ImageManipulator.SaveFormat.PNG, compress: 1 },
      );

      setCapturedImage(cropped.uri);
      const ocrText = await recognizeText(cropped.uri);

      if (scanStep === "name") {
        // === PASO 1: Escanear nombre ===
        const pokemonName = extractPokemonName(ocrText);

        // Consultar PokéAPI si se encontró un nombre
        let pokemonInfo: PokemonInfo | null = null;
        if (pokemonName) {
          pokemonInfo = await getPokemonInfo(pokemonName);
        }

        setTempNameData({ text: ocrText, name: pokemonName, info: pokemonInfo });
        setScanStep("number");
      } else if (scanStep === "number") {
        // === PASO 2: Escanear número ===
        const cardNumber = extractCardNumber(ocrText);

        setResult({
          nameText: tempNameData?.text || "",
          numberText: ocrText,
          pokemonName: tempNameData?.name || null,
          cardNumber,
          pokemonInfo: tempNameData?.info || null,
        });
        setScanStep("done");
      }
    } catch (error: any) {
      console.error("Error al escanear:", error);
      setResult({
        nameText: tempNameData?.text || "",
        numberText: "",
        pokemonName: tempNameData?.name || null,
        cardNumber: null,
        pokemonInfo: tempNameData?.info || null,
        error: error.message,
      });
      setScanStep("done");
    } finally {
      setScanning(false);
    }
  }, [scanning, scanStep, tempNameData]);

  const resetScan = () => {
    setResult(null);
    setCapturedImage(null);
    setTempNameData(null);
    setScanStep("name");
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

  // ─── Resultado final ───
  if (scanStep === "done" && result) {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.resultContainer}
      >
        <Text style={styles.title}>Resultado</Text>

        {capturedImage && (
          <View style={styles.cropPreviewBox}>
            <Text style={styles.cropLabel}>Zona escaneada:</Text>
            <Image source={{ uri: capturedImage }} style={styles.cropImage} />
          </View>
        )}

        {result.error ? (
          <View style={styles.card}>
            <Text style={styles.cardIcon}>⚠️</Text>
            <Text style={styles.errorText}>{result.error}</Text>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardIcon}>
              {result.pokemonName ? "✅" : "🔍"}
            </Text>

            {/* Nombre del Pokémon */}
            <Text style={styles.label}>Pokémon</Text>
            <Text style={styles.pokemonName}>
              {result.pokemonName || "No detectado"}
            </Text>

            {/* Info de PokéAPI */}
            {result.pokemonInfo && (
              <View style={styles.pokeInfoRow}>
                <View style={styles.pokeInfoBadge}>
                  <Text style={styles.pokeInfoLabel}>Pokédex</Text>
                  <Text style={styles.pokeInfoValue}>
                    #{result.pokemonInfo.nationalDex}
                  </Text>
                </View>
                <View style={styles.pokeInfoBadge}>
                  <Text style={styles.pokeInfoLabel}>Generación</Text>
                  <Text style={styles.pokeInfoValue}>
                    {formatGeneration(result.pokemonInfo.generationNumber)}
                  </Text>
                </View>
              </View>
            )}

            <View style={styles.rawBox}>
              <Text style={styles.rawLabel}>OCR nombre:</Text>
              <Text style={styles.rawText}>
                {result.nameText || "(vacío)"}
              </Text>
            </View>

            {/* Número de carta */}
            <Text style={[styles.label, { marginTop: 16 }]}>
              Número de carta
            </Text>
            <Text style={styles.cardNumber}>
              {result.cardNumber || "No detectado"}
            </Text>
            <View style={styles.rawBox}>
              <Text style={styles.rawLabel}>OCR número:</Text>
              <Text style={styles.rawText}>
                {result.numberText || "(vacío)"}
              </Text>
            </View>

            {!result.pokemonName && !result.cardNumber && (
              <Text style={styles.tipText}>
                💡 Tips: buena luz, carta recta, dentro del recuadro
              </Text>
            )}
          </View>
        )}

        <TouchableOpacity style={styles.btn} onPress={resetScan}>
          <Text style={styles.btnText}>Escanear otra carta</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  // ─── Cámara ───
  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={styles.camera} facing="back" />

      {/* Overlay elements con posicionamiento absoluto */}
      <View style={styles.overlayContainer}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.stepIndicator}>
            {scanStep === "name" ? "1/2" : "2/2"}
          </Text>
          <Text style={styles.title}>
            {scanStep === "name" ? "Escanear Nombre" : "Escanear Número"}
          </Text>
          <Text style={styles.subtitle}>
            {scanStep === "name"
              ? "Acercá la cámara al nombre del Pokémon"
              : "Acercá la cámara al número de la carta"}
          </Text>
        </View>

        {/* Info del paso anterior */}
        {scanStep === "number" && tempNameData && (
          <View style={styles.stepInfo}>
            <Text style={styles.stepInfoText}>
              ✓ {tempNameData.name || tempNameData.text || "?"}
              {tempNameData.info &&
                ` · #${tempNameData.info.nationalDex} · ${formatGeneration(tempNameData.info.generationNumber)}`}
            </Text>
          </View>
        )}

        {/* Zona de escaneo central - posición absoluta en el centro exacto */}
        <View style={styles.scanZoneWrapper}>
          <View style={styles.scanZone}>
            <View style={[styles.scanCorner, styles.scanTopLeft]} />
            <View style={[styles.scanCorner, styles.scanTopRight]} />
            <View style={[styles.scanCorner, styles.scanBottomLeft]} />
            <View style={[styles.scanCorner, styles.scanBottomRight]} />
            <Text style={styles.scanZoneText}>
              {scanStep === "name" ? "📛 NOMBRE" : "🔢 NÚMERO"}
            </Text>
          </View>
          <Text style={styles.scanHint}>
            {scanStep === "name"
              ? "Que el nombre ocupe todo el recuadro"
              : "Ej: 019/088"}
          </Text>
        </View>

        {/* Controles */}
        <View style={styles.controls}>
          {scanning ? (
            <View style={styles.scanningBox}>
              <ActivityIndicator size="large" color="#fff" />
              <Text style={styles.scanningText}>Leyendo...</Text>
            </View>
          ) : (
            <TouchableOpacity style={styles.captureBtn} onPress={takePicture}>
              <View style={styles.captureBtnInner} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

// ─── Lógica de extracción de número de carta ───
function extractCardNumber(rawText: string): string | null {
  if (!rawText || rawText.trim().length === 0) return null;

  // Buscar patrón XXX/XXX (número de carta típico de Pokémon TCG)
  const match = rawText.match(/(\d{1,3})\s*[\/\\]\s*(\d{1,3})/);
  if (match) {
    return `${match[1]}/${match[2]}`;
  }

  // Buscar solo números si no hay formato típico
  const numbers = rawText.match(/\d{1,3}/g);
  if (numbers && numbers.length >= 1) {
    return numbers.join("/");
  }

  return null;
}

// ─── Lógica de extracción de nombre ───
function extractPokemonName(rawText: string): string | null {
  if (!rawText || rawText.trim().length === 0) return null;

  // Separar por líneas para procesar
  const lines = rawText.split(/[\r\n]+/);

  // Filtrar líneas que son de evolución (no contienen el nombre principal)
  const evolutionPatterns = [
    /evoluciona\s+de/i,
    /evolves\s+from/i,
    /evolucion/i,
    /fase\s*\d/i,
    /stage\s*\d/i,
    /básico/i,
    /basic/i,
  ];

  // Buscar en líneas que NO sean de evolución primero
  const mainLines = lines.filter(
    (line) => !evolutionPatterns.some((pattern) => pattern.test(line)),
  );

  // Función para buscar pokémon en un texto
  const findPokemonInText = (text: string): string | null => {
    const cleaned = text
      .replace(/[^a-zA-ZáéíóúñÁÉÍÓÚÑ\s\-'.]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (cleaned.length < 2) return null;

    // Match exacto (case insensitive)
    for (const pokemon of KNOWN_POKEMON) {
      const escaped = pokemon.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`\\b${escaped}\\b`, "i");
      if (regex.test(cleaned)) return pokemon;
    }

    // Fuzzy match (tolera 1-2 errores OCR)
    const words = cleaned.split(/[\s\-]+/);
    for (const pokemon of KNOWN_POKEMON) {
      const target = pokemon.toLowerCase().replace(/[\s\-\.]/g, "");
      for (const word of words) {
        const w = word.toLowerCase();
        if (Math.abs(w.length - target.length) > 2) continue;
        if (target.length < 4) continue;

        let diff = 0;
        const minLen = Math.min(w.length, target.length);
        for (let i = 0; i < minLen; i++) {
          if (w[i] !== target[i]) diff++;
          if (diff > 2) break;
        }
        diff += Math.abs(w.length - target.length);
        if (diff <= 2) return pokemon;
      }
    }

    return null;
  };

  // 1. Buscar en líneas principales (no de evolución)
  for (const line of mainLines) {
    const found = findPokemonInText(line);
    if (found) return found;
  }

  // 2. Si no encontró en líneas principales, buscar en todo el texto
  //    pero excluyendo lo que viene después de "evoluciona de" / "evolves from"
  const textWithoutEvolution = rawText
    .replace(/evoluciona\s+de\s+\w+/gi, "")
    .replace(/evolves\s+from\s+\w+/gi, "");

  const found = findPokemonInText(textWithoutEvolution);
  if (found) return found;

  // 3. Fallback: primera palabra que parezca nombre
  const allWords = rawText
    .replace(/[^a-zA-ZáéíóúñÁÉÍÓÚÑ\s\-'.]/g, " ")
    .split(/[\s\-]+/);
  const first = allWords.find(
    (w) => w.length >= 3 && w.length <= 20 && /^[A-Z]/.test(w),
  );

  return first || null;
}

// ─── Estilos ───
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#1a1a2e" },
  camera: { flex: 1 },
  overlayContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "flex-start",
  },

  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  overlay: { paddingTop: 70, alignItems: "center" },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#fff",
    textAlign: "center",
    marginTop: 8,
  },
  subtitle: {
    fontSize: 14,
    color: "rgba(255,255,255,0.6)",
    marginTop: 6,
    textAlign: "center",
  },
  stepIndicator: {
    fontSize: 14,
    fontWeight: "700",
    color: "#e94560",
    backgroundColor: "rgba(233,69,96,0.2)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    overflow: "hidden",
  },
  stepInfo: {
    marginHorizontal: 20,
    marginTop: 12,
    backgroundColor: "rgba(76,175,80,0.2)",
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(76,175,80,0.5)",
  },
  stepInfoText: {
    color: "#81c784",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },

  // Zona de escaneo central - posición absoluta en el centro exacto de la pantalla
  scanZoneWrapper: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    justifyContent: "center",
    alignItems: "center",
    pointerEvents: "none",
  },
  scanZone: {
    width: SCREEN_WIDTH * 0.75,
    height: 80,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 12,
  },
  scanCorner: {
    position: "absolute",
    width: 24,
    height: 24,
  },
  scanTopLeft: {
    top: -2,
    left: -2,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderColor: "#e94560",
    borderTopLeftRadius: 8,
  },
  scanTopRight: {
    top: -2,
    right: -2,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderColor: "#e94560",
    borderTopRightRadius: 8,
  },
  scanBottomLeft: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderColor: "#e94560",
    borderBottomLeftRadius: 8,
  },
  scanBottomRight: {
    bottom: -2,
    right: -2,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderColor: "#e94560",
    borderBottomRightRadius: 8,
  },
  scanZoneText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: 2,
  },
  scanHint: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 13,
    marginTop: 12,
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

  resultContainer: {
    padding: 20,
    paddingTop: 60,
    alignItems: "center",
    justifyContent: "center",
    flexGrow: 1,
  },

  cropPreviewBox: {
    width: "100%",
    alignItems: "center",
    marginBottom: 16,
  },
  cropLabel: { fontSize: 12, color: "rgba(255,255,255,0.4)", marginBottom: 6 },
  cropImage: {
    width: SCREEN_WIDTH - 60,
    height: 60,
    borderRadius: 8,
    resizeMode: "contain",
    backgroundColor: "rgba(255,255,255,0.05)",
  },

  card: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 16,
    padding: 24,
    width: "100%",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  cardIcon: { fontSize: 40, marginBottom: 8 },
  label: { fontSize: 14, color: "rgba(255,255,255,0.6)", marginBottom: 4 },
  pokemonName: {
    fontSize: 32,
    fontWeight: "800",
    color: "#e94560",
    marginBottom: 8,
    textAlign: "center",
  },
  cardNumber: {
    fontSize: 24,
    fontWeight: "700",
    color: "#4fc3f7",
    marginBottom: 8,
    textAlign: "center",
  },
  pokeInfoRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  pokeInfoBadge: {
    backgroundColor: "rgba(233,69,96,0.15)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(233,69,96,0.3)",
  },
  pokeInfoLabel: {
    fontSize: 10,
    color: "rgba(255,255,255,0.5)",
    marginBottom: 2,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  pokeInfoValue: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
  },
  errorText: { fontSize: 16, color: "#ff6b6b", textAlign: "center" },
  warningText: {
    fontSize: 16,
    color: "#ffd93d",
    textAlign: "center",
    marginBottom: 12,
  },
  rawBox: {
    width: "100%",
    backgroundColor: "rgba(0,0,0,0.3)",
    borderRadius: 10,
    padding: 14,
    marginTop: 12,
  },
  rawLabel: { fontSize: 12, color: "rgba(255,255,255,0.5)", marginBottom: 6 },
  rawText: {
    fontSize: 14,
    color: "rgba(255,255,255,0.8)",
    fontFamily: "monospace",
  },
  tipText: {
    fontSize: 13,
    color: "rgba(255,255,255,0.5)",
    marginTop: 14,
    textAlign: "center",
  },

  btn: {
    marginTop: 24,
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
