import logger from '../lib/logger';
// Servicio para interactuar con la API de Spoonacular
// Spoonacular es una API gratuita para recetas y alimentos

const SPOONACULAR_API_KEY = import.meta.env.VITE_SPOONACULAR_API_KEY || 'YOUR_API_KEY';
const SPOONACULAR_BASE_URL = 'https://api.spoonacular.com/recipes';

/**
 * Buscar recetas por ingredientes
 * @param {string[]} ingredients - Lista de ingredientes
 * @param {number} number - Número de resultados
 * @returns {Promise<Array>} - Lista de recetas encontradas
 */
export async function searchRecipesByIngredients(ingredients, number = 12) {
  if (!ingredients || ingredients.length === 0) return [];
  
  try {
    const ingredientsParam = ingredients.join(',+');
    const response = await fetch(
      `${SPOONACULAR_BASE_URL}/findByIngredients?apiKey=${SPOONACULAR_API_KEY}&ingredients=${ingredientsParam}&number=${number}&ranking=1&ignorePantry=true`
    );
    
    if (!response.ok) {
      throw new Error(`Spoonacular API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    return data.map(recipe => ({
      id: recipe.id,
      title: recipe.title,
      image: recipe.image,
      imageType: recipe.imageType,
      usedIngredients: recipe.usedIngredients || [],
      missedIngredients: recipe.missedIngredients || [],
      usedIngredientCount: recipe.usedIngredientCount,
      missedIngredientCount: recipe.missedIngredientCount,
      sourceUrl: recipe.sourceUrl,
    }));
  } catch (error) {
    logger.error('Error searching recipes by ingredients:', error);
    return [];
  }
}

/**
 * Obtener detalles completos de una receta
 * @param {number} id - ID de la receta
 * @returns {Promise<object|null>} - Detalles de la receta
 */
export async function getRecipeDetails(id) {
  try {
    const response = await fetch(
      `${SPOONACULAR_BASE_URL}/${id}/information?apiKey=${SPOONACULAR_API_KEY}&includeNutrition=true`
    );
    
    if (!response.ok) {
      throw new Error(`Spoonacular API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    return {
      id: data.id,
      title: data.title,
      image: data.image,
      imageType: data.imageType,
      readyInMinutes: data.readyInMinutes,
      servings: data.servings,
      sourceUrl: data.sourceUrl,
      summary: data.summary,
      instructions: data.instructions,
      diets: data.diets || [],
      dishTypes: data.dishTypes || [],
      cuisines: data.cuisines || [],
      healthScore: data.healthScore,
      spoonacularScore: data.spoonacularScore,
      ingredients: data.extendedIngredients || [],
      nutrition: data.nutrition?.nutrients || [],
      steps: data.analyzedInstructions?.[0]?.steps || [],
    };
  } catch (error) {
    logger.error('Error getting recipe details:', error);
    return null;
  }
}

/**
 * Buscar recetas aleatorias
 * @param {string[]} tags - Filtros (vegetariana, sin gluten, etc.)
 * @returns {Promise<Array>} - Lista de recetas aleatorias
 */
export async function getRandomRecipes(tags = []) {
  try {
    const tagsParam = tags.join(',');
    const response = await fetch(
      `${SPOONACULAR_BASE_URL}/random?apiKey=${SPOONACULAR_API_KEY}&number=6&tags=${tagsParam}`
    );
    
    if (!response.ok) {
      throw new Error(`Spoonacular API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    return data.recipes.map(recipe => ({
      id: recipe.id,
      title: recipe.title,
      image: recipe.image,
      imageType: recipe.imageType,
      readyInMinutes: recipe.readyInMinutes,
      servings: recipe.servings,
      sourceUrl: recipe.sourceUrl,
      summary: recipe.summary,
      instructions: recipe.instructions,
      diets: recipe.diets || [],
      dishTypes: recipe.dishTypes || [],
      cuisines: recipe.cuisines || [],
      healthScore: recipe.healthScore,
      spoonacularScore: recipe.spoonacularScore,
      ingredients: recipe.extendedIngredients || [],
      nutrition: recipe.nutrition?.nutrients || [],
      steps: recipe.analyzedInstructions?.[0]?.steps || [],
    }));
  } catch (error) {
    logger.error('Error getting random recipes:', error);
    return [];
  }
}

/**
 * Buscar recetas por nombre
 * @param {string} query - Término de búsqueda
 * @param {number} number - Número de resultados
 * @returns {Promise<Array>} - Lista de recetas encontradas
 */
export async function searchRecipesByName(query, number = 12) {
  try {
    const response = await fetch(
      `${SPOONACULAR_BASE_URL}/search?apiKey=${SPOONACULAR_API_KEY}&query=${encodeURIComponent(query)}&number=${number}`
    );
    
    if (!response.ok) {
      throw new Error(`Spoonacular API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    return data.results.map(recipe => ({
      id: recipe.id,
      title: recipe.title,
      image: recipe.image,
      imageType: recipe.imageType,
      nutrition: recipe.nutrition || null,
    }));
  } catch (error) {
    logger.error('Error searching recipes by name:', error);
    return [];
  }
}

/**
 * Ingredientes comunes para autocompletado
 */
export const COMMON_INGREDIENTS = [
  'pollo', 'carne', 'pescado', 'arroz', 'pasta', 'patatas', 'tomate',
  'cebolla', 'ajo', 'aceite', 'huevos', 'leche', 'queso', 'pan',
  'aguacate', 'frijoles', 'lentejas', 'garbanzos', 'espinacas', 'lechuga',
  'zanahoria', 'pimiento', 'calabacín', 'berenjena', 'champiñones',
  'limón', 'ajo', 'perejil', 'cilantro', 'menta', 'ajo', 'jugo de naranja',
  'miel', 'mantequilla', 'harina', 'azúcar', 'sal', 'pimienta',
  'paprika', 'comino', 'orégano', 'albahaca', 'tomillo', 'ajo en polvo',
  'chocolate', 'cacao', 'café', 'té', 'agua', 'vinagre',
  'yogur', 'crema', 'mantequilla', 'nueces', 'almendras', 'pasas',
];

/**
 * Opciones de preferencias dietéticas
 */
export const DIETARY_TAGS = [
  { id: 'vegetarian', label: 'Vegetariana', emoji: '🥦' },
  { id: 'vegan', label: 'Vegana', emoji: '��' },
  { id: 'gluten free', label: 'Sin gluten', emoji: '🚫🌾' },
  { id: 'high protein', label: 'Alta en proteínas', emoji: '💪' },
  { id: 'low carb', label: 'Baja en carbohidratos', emoji: '🥗' },
  { id: 'healthy', label: 'Saludable', emoji: '🥑' },
  { id: 'comfort food', label: 'Comida reconfortante', emoji: '🔥' },
  { id: 'dessert', label: 'Postre', emoji: '🍰' },
  { id: 'main course', label: 'Plato principal', emoji: '🍽️' },
  { id: 'snack', label: 'Snack', emoji: '🍿' },
];

/**
 * Calcular el tiempo total de una receta
 * @param {object} recipe - Receta
 * @returns {string} - Tiempo formateado
 */
export function formatRecipeTime(recipe) {
  if (!recipe.readyInMinutes) return 'Tiempo desconocido';
  const hours = Math.floor(recipe.readyInMinutes / 60);
  const minutes = recipe.readyInMinutes % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes} min`;
}

/**
 * Obtener el nivel de dificultad de una receta
 * @param {object} recipe - Receta
 * @returns {string} - Nivel de dificultad
 */
export function getRecipeDifficulty(recipe) {
  const stepCount = recipe.steps?.length || 0;
  const ingredientCount = recipe.ingredients?.length || 0;
  
  if (stepCount <= 3 && ingredientCount <= 5) return 'Fácil';
  if (stepCount <= 6 && ingredientCount <= 10) return 'Media';
  return 'Difícil';
}

/**
 * Calcular el porcentaje de ingredientes disponibles
 * @param {object} recipe - Receta
 * @returns {number} - Porcentaje
 */
export function getIngredientMatchPercentage(recipe) {
  if (!recipe.usedIngredientCount && !recipe.missedIngredientCount) return 100;
  const total = recipe.usedIngredientCount + recipe.missedIngredientCount;
  if (total === 0) return 100;
  return Math.round((recipe.usedIngredientCount / total) * 100);
}

export default {
  searchRecipesByIngredients,
  getRecipeDetails,
  getRandomRecipes,
  searchRecipesByName,
  formatRecipeTime,
  getRecipeDifficulty,
  getIngredientMatchPercentage,
  COMMON_INGREDIENTS,
  DIETARY_TAGS,
};
