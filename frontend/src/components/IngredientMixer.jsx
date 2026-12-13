import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { readLS } from '../lib/safeStorage';

// Ingredientes para el minijuego
const INGREDIENTS = [
  { id: 'tomate', name: 'Tomate', emoji: '🍅', color: 'text-red-400' },
  { id: 'harina', name: 'Harina', emoji: '🌾', color: 'text-amber-300' },
  { id: 'huevo', name: 'Huevo', emoji: '🥚', color: 'text-yellow-300' },
  { id: 'queso', name: 'Queso', emoji: '🧀', color: 'text-yellow-200' },
  { id: 'aceite', name: 'Aceite', emoji: '🫒', color: 'text-green-400' },
  { id: 'ajo', name: 'Ajo', emoji: '�', color: 'text-cream-300' },
  { id: 'cebolla', name: 'Cebolla', emoji: '🧅', color: 'text-yellow-400' },
  { id: 'patata', name: 'Patata', emoji: '��', color: 'text-brown-400' },
  { id: 'leche', name: 'Leche', emoji: '🥛', color: 'text-white' },
  { id: 'sal', name: 'Sal', emoji: '🧂', color: 'text-gray-300' },
  { id: 'pimienta', name: 'Pimienta', emoji: '�', color: 'text-gray-400' },
  { id: 'mantequilla', name: 'Mantequilla', emoji: '🧈', color: 'text-yellow-200' },
];

// Recetas que se pueden descubrir
const RECIPES = [
  {
    id: 'tortilla',
    name: 'Tortilla de Patatas',
    ingredients: ['patata', 'huevo', 'aceite', 'sal'],
    emoji: '🍳',
    description: 'Clásica tortilla española',
  },
  {
    id: 'salsa',
    name: 'Salsa de Tomate',
    ingredients: ['tomate', 'ajo', 'aceite', 'sal'],
    emoji: '🍝',
    description: 'Salsa fresca y sabrosa',
  },
  {
    id: 'pan',
    name: 'Pan casero',
    ingredients: ['harina', 'agua', 'sal'],
    emoji: '�',
    description: 'Pan recién horneado',
  },
  {
    id: 'quesadilla',
    name: 'Quesadilla',
    ingredients: ['harina', 'queso', 'mantequilla'],
    emoji: '🥟',
    description: 'Rellena de queso fundido',
  },
];

/**
 * IngredientMixer - Minijuego de combinar ingredientes
 *
 * Al hacer doble clic en "Miha" en el footer, se abre este minijuego
 * donde se pueden arrastrar ingredientes a una tabla de mezcla
 * para descubrir recetas ocultas.
 */
export default function IngredientMixer({ onClose }) {
  const [selectedIngredients, setSelectedIngredients] = useState([]);
  const [discoveredRecipes, setDiscoveredRecipes] = useState([]);
  const [showRecipe, setShowRecipe] = useState(null);
  const [mixCount, setMixCount] = useState(0);

  // Cargar recetas descubiertas desde localStorage
  useEffect(() => {
    const saved = readLS('discoveredRecipes', []);
    setDiscoveredRecipes(saved);
  }, []);

  // Guardar receta descubierta
  const saveDiscoveredRecipe = (recipe) => {
    const newDiscovered = [...new Set([...discoveredRecipes, recipe.id])];
    setDiscoveredRecipes(newDiscovered);
    localStorage.setItem('discoveredRecipes', JSON.stringify(newDiscovered));
  };

  // Añadir ingrediente a la mezcla
  const addIngredient = (ingredient) => {
    if (selectedIngredients.length >= 6) return;
    if (selectedIngredients.find(i => i.id === ingredient.id)) return;

    setSelectedIngredients([...selectedIngredients, ingredient]);
    setMixCount(prev => prev + 1);
  };

  // Quitar ingrediente de la mezcla
  const removeIngredient = (ingredientId) => {
    setSelectedIngredients(selectedIngredients.filter(i => i.id !== ingredientId));
  };

  // Mezclar ingredientes y comprobar si forma una receta
  const mixIngredients = () => {
    if (selectedIngredients.length < 2) return;

    const ingredientIds = selectedIngredients.map(i => i.id).sort();

    // Buscar receta que coincida
    const foundRecipe = RECIPES.find(recipe => {
      const recipeIds = [...recipe.ingredients].sort();
      return (
        recipeIds.length === ingredientIds.length &&
        recipeIds.every((id, i) => id === ingredientIds[i])
      );
    });

    if (foundRecipe) {
      setShowRecipe(foundRecipe);
      if (!discoveredRecipes.includes(foundRecipe.id)) {
        saveDiscoveredRecipe(foundRecipe);
      }
    } else {
      // No se encontró receta, pero se puede intentar otra combinación
      setShowRecipe({
        id: 'unknown',
        name: 'Mezcla misteriosa',
        emoji: '❓',
        description: 'No es una receta conocida... ¡intenta otra combinación!',
      });
    }
  };

  // Limpiar la tabla de mezcla
  const clearMix = () => {
    setSelectedIngredients([]);
    setShowRecipe(null);
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[9999] overflow-y-auto">
      <motion.div
        className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-mint rounded-3xl max-w-4xl w-full mx-4 my-8 p-6 relative"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.8, opacity: 0 }}
        transition={{ type: 'spring', damping: 15 }}
      >
        {/* Botón de cerrar */}
        <button
          onClick={onClose}
          className="absolute -top-3 -right-3 w-8 h-8 bg-rosa rounded-full flex items-center justify-center text-white font-bold hover:shadow-[0_0_10px_rgba(244,114,182,0.5)] transition-all card-hover"
        >
          ✕
        </button>

        {/* Título */}
        <div className="text-center mb-6">
          <h2 className="text-2xl font-bold text-rosa title-miha mb-2">
            🥣 Minijuego: Combina Ingredientes
          </h2>
          <p className="text-sm text-gray-400">
            Arrastra ingredientes a la tabla y mezcla para descubrir recetas ocultas
          </p>
        </div>

        {/* Recetas descubiertas */}
        {discoveredRecipes.length > 0 && (
          <div className="mb-6">
            <h3 className="text-sm font-bold text-mint mb-2">Recetas descubiertas:</h3>
            <div className="flex flex-wrap gap-2">
              {discoveredRecipes.map(recipeId => {
                const recipe = RECIPES.find(r => r.id === recipeId);
                if (!recipe) return null;
                return (
                  <div
                    key={recipe.id}
                    className="px-3 py-1 bg-[#0F0A1A]/50 border border-mint/30 rounded-lg text-sm flex items-center gap-1"
                  >
                    <span>{recipe.emoji}</span>
                    <span>{recipe.name}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Ingredientes disponibles */}
        <div className="mb-6">
          <h3 className="text-sm font-bold text-lilac mb-2">Ingredientes disponibles:</h3>
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
            {INGREDIENTS.map(ingredient => (
              <motion.button
                key={ingredient.id}
                className={`p-2 bg-[#0F0A1A]/50 border border-lilac/20 rounded-xl text-center cursor-pointer transition-all card-hover ${ingredient.color}`}
                onClick={() => addIngredient(ingredient)}
                whileHover={{ scale: 1.1, y: -2 }}
                whileTap={{ scale: 0.95 }}
                title={`Añadir ${ingredient.name}`}
              >
                <span className="text-2xl">{ingredient.emoji}</span>
                <div className="text-xs mt-1">{ingredient.name}</div>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Tabla de mezcla */}
        <div className="mb-6">
          <h3 className="text-sm font-bold text-rosa mb-2">Tabla de mezcla:</h3>
          <div className="bg-[#0F0A1A]/50 border-2 border-dashed border-lilac/30 rounded-2xl p-4 min-h-[100px] flex flex-wrap gap-2 items-center">
            {selectedIngredients.length === 0 ? (
              <p className="text-gray-500 text-center w-full">
                Arrastra ingredientes aquí para mezclarlos
              </p>
            ) : (
              selectedIngredients.map(ingredient => (
                <motion.div
                  key={ingredient.id}
                  className={`flex items-center gap-1 px-3 py-1 bg-gradient-to-r from-mint/20 to-lilac/20 border border-mint/30 rounded-lg ${ingredient.color}`}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                >
                  <span>{ingredient.emoji}</span>
                  <span className="text-xs">{ingredient.name}</span>
                  <button
                    onClick={() => removeIngredient(ingredient.id)}
                    className="ml-1 text-gray-400 hover:text-rosa transition-colors"
                  >
                    ✕
                  </button>
                </motion.div>
              ))
            )}
          </div>
        </div>

        {/* Botones de acción */}
        <div className="flex justify-center gap-4 mb-6">
          <button
            onClick={mixIngredients}
            disabled={selectedIngredients.length < 2}
            className={`px-6 py-3 rounded-full font-bold transition-all card-hover ${
              selectedIngredients.length >= 2
                ? 'bg-gradient-to-r from-mint to-lilac text-[#0F0A1A] hover:shadow-[0_0_15px_rgba(127,239,189,0.5)]'
                : 'bg-[#1a1a2e] border border-lilac text-gray-500 cursor-not-allowed'
            }`}
          >
            🔄 Mezclar ({selectedIngredients.length}/6)
          </button>
          <button
            onClick={clearMix}
            className="px-6 py-3 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-full font-bold hover:bg-[#2a1a3e] hover:text-rosa transition-all card-hover"
          >
            🧹 Limpiar
          </button>
        </div>

        {/* Resultado de la mezcla */}
        <AnimatePresence>
          {showRecipe && (
            <motion.div
              className="bg-gradient-to-br from-[#0F0A1A]/50 to-[#1a0a2e]/50 border border-mint/30 rounded-2xl p-4 text-center"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <div className="text-4xl mb-2">{showRecipe.emoji}</div>
              <h3 className="text-xl font-bold text-rosa mb-1">{showRecipe.name}</h3>
              <p className="text-sm text-gray-300">{showRecipe.description}</p>
              {showRecipe.id !== 'unknown' && !discoveredRecipes.includes(showRecipe.id) && (
                <p className="text-xs text-mint mt-2">✨ ¡Nueva receta descubierta!</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Contador de mezclas */}
        <div className="text-center mt-4 text-xs text-gray-500">
          Mezclas realizadas: {mixCount}
        </div>
      </motion.div>
    </div>
  );
}
