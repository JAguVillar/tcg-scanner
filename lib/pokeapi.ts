/**
 * Cliente para PokéAPI - obtiene info del Pokémon
 * https://pokeapi.co/
 */

export interface PokemonInfo {
  name: string;
  generation: string;
  generationNumber: number;
  nationalDex: number;
}

/**
 * Busca un Pokémon en la PokéAPI y devuelve su generación y número de Pokédex
 */
export async function getPokemonInfo(
  pokemonName: string,
): Promise<PokemonInfo | null> {
  try {
    // Normalizar nombre: minúsculas, sin espacios extra, manejar casos especiales
    const normalizedName = normalizePokemonName(pokemonName);

    const res = await fetch(
      `https://pokeapi.co/api/v2/pokemon-species/${normalizedName}`,
    );

    if (!res.ok) {
      if (res.status === 404) {
        console.log(`Pokémon "${pokemonName}" no encontrado en PokéAPI`);
        return null;
      }
      throw new Error(`PokéAPI error: ${res.status}`);
    }

    const data = await res.json();

    // Extraer generación (ej: "generation-iv" -> 4)
    const generationRaw = data.generation?.name || "unknown";
    const generationNumber = parseGenerationNumber(generationRaw);

    // Extraer número de Pokédex Nacional
    const nationalEntry = data.pokedex_numbers?.find(
      (p: any) => p.pokedex?.name === "national",
    );
    const nationalDex = nationalEntry?.entry_number || 0;

    return {
      name: data.name,
      generation: generationRaw,
      generationNumber,
      nationalDex,
    };
  } catch (error: any) {
    console.error("PokéAPI Error:", error);
    return null;
  }
}

/**
 * Normaliza el nombre del Pokémon para la API
 * Maneja casos especiales como "Mr. Mime" -> "mr-mime"
 */
function normalizePokemonName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-") // espacios -> guiones
    .replace(/\./g, "") // quitar puntos (Mr. Mime -> Mr Mime)
    .replace(/[']/g, "") // quitar apóstrofes (Farfetch'd -> Farfetchd)
    .replace(/♀/g, "-f") // Nidoran♀ -> nidoran-f
    .replace(/♂/g, "-m"); // Nidoran♂ -> nidoran-m
}

/**
 * Convierte "generation-iv" a número 4
 */
function parseGenerationNumber(genString: string): number {
  const romanNumerals: Record<string, number> = {
    i: 1,
    ii: 2,
    iii: 3,
    iv: 4,
    v: 5,
    vi: 6,
    vii: 7,
    viii: 8,
    ix: 9,
  };

  const match = genString.match(/generation-(\w+)/);
  if (match) {
    return romanNumerals[match[1]] || 0;
  }
  return 0;
}

/**
 * Formatea la generación para mostrar (ej: "Gen 4" o "Generación IV")
 */
export function formatGeneration(genNumber: number): string {
  const romanNumerals = [
    "",
    "I",
    "II",
    "III",
    "IV",
    "V",
    "VI",
    "VII",
    "VIII",
    "IX",
  ];
  return `Gen ${romanNumerals[genNumber] || genNumber}`;
}
