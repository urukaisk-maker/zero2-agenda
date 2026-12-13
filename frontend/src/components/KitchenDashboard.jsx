import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNotification } from '../components/NotificationSystem';
import { sanitizeHtml } from '../lib/sanitize';
import { readLS } from '../lib/safeStorage';
import {
  searchRecipesByIngredients,
  getRandomRecipes,
  getRecipeDetails,
  COMMON_INGREDIENTS,
  DIETARY_TAGS,
  formatRecipeTime,
  getRecipeDifficulty,
  getIngredientMatchPercentage,
} from '../services/spoonacular';

/**
 * KitchenDashboard - Panel de cocina mejorado con:
 * - Nevera virtual para ingredientes
 * - Búsqueda por ingredientes
 * - Modo "Miha decide por mí" (dado virtual)
 * - Recetario personal con notas y fotos
 */
export default function KitchenDashboard() {
  const [ingredients, setIngredients] = useState([]);
  const [ingredientInput, setIngredientInput] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [showRecipeDetails, setShowRecipeDetails] = useState(false);
  const [dietaryTags, setDietaryTags] = useState([]);
  const [showPersonalRecipes, setShowPersonalRecipes] = useState(false);
  const [personalRecipes, setPersonalRecipes] = useState([]);
  const [showAddNote, setShowAddNote] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [notePhoto, setNotePhoto] = useState('');
  const { addNotification } = useNotification();

  // Cargar recetas personales desde localStorage
  useEffect(() => {
    const saved = readLS('personalRecipes', []);
    setPersonalRecipes(saved);
  }, []);

  // Autocompletado de ingredientes
  const filteredIngredients = ingredientInput.trim()
    ? COMMON_INGREDIENTS.filter(ing =>
        ing.toLowerCase().includes(ingredientInput.toLowerCase()) &&
        !ingredients.includes(ing)
      ).slice(0, 5)
    : [];

  // Añadir ingrediente
  const addIngredient = (ingredient) => {
    if (ingredient && !ingredients.includes(ingredient)) {
      setIngredients([...ingredients, ingredient]);
    }
    setIngredientInput('');
  };

  // Añadir ingrediente desde input (Enter)
  const handleIngredientKeyPress = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addIngredient(ingredientInput.trim());
    }
  };

  // Eliminar ingrediente
  const removeIngredient = (ingredient) => {
    setIngredients(ingredients.filter(ing => ing !== ingredient));
  };

  // Buscar recetas por ingredientes
  const searchRecipes = async () => {
    if (ingredients.length === 0) {
      addNotification('Añade al menos un ingrediente', 'warning');
      return;
    }

    setLoading(true);
    try {
      const results = await searchRecipesByIngredients(ingredients, 12);
      setSearchResults(results);
      addNotification(
        `Encontradas ${results.length} recetas con tus ingredientes`,
        'success'
      );
    } catch (error) {
      addNotification('Error al buscar recetas', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Modo "Miha decide por mí" - dado virtual
  const mihaDecide = async () => {
    setLoading(true);
    try {
      const tags = [...dietaryTags];
      const results = await getRandomRecipes(tags);
      
      if (results.length > 0) {
        // "Tirar el dado" - seleccionar una receta aleatoria
        const randomIndex = Math.floor(Math.random() * results.length);
        const selected = results[randomIndex];
        
        // Animación del dado
        addNotification(
          `🎲 Miha ha decidido: ${selected.title}`,
          'success'
        );
        
        setSelectedRecipe(selected);
        setShowRecipeDetails(true);
      }
    } catch (error) {
      addNotification('Error al decidir Miha', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Ver detalles de una receta
  const viewRecipeDetails = async (recipeId) => {
    setLoading(true);
    try {
      const details = await getRecipeDetails(recipeId);
      setSelectedRecipe(details);
      setShowRecipeDetails(true);
    } catch (error) {
      addNotification('Error al cargar detalles', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Guardar receta en el recetario personal
  const saveToPersonalRecipes = (recipe) => {
    const existing = personalRecipes.find(r => r.id === recipe.id);
    if (existing) {
      addNotification('Esta receta ya está guardada', 'warning');
      return;
    }

    const newRecipe = {
      id: recipe.id,
      title: recipe.title,
      image: recipe.image,
      notes: '',
      photo: '',
      savedAt: new Date().toISOString(),
      source: 'spoonacular',
    };

    const updated = [...personalRecipes, newRecipe];
    setPersonalRecipes(updated);
    localStorage.setItem('personalRecipes', JSON.stringify(updated));
    addNotification(`Guardado en tu recetario: ${recipe.title}`, 'success');
  };

  // Añadir nota a una receta personal
  const addNoteToRecipe = (recipeId, note, photo) => {
    const updated = personalRecipes.map(r =>
      r.id === recipeId
        ? { ...r, notes: note, photo: photo, updatedAt: new Date().toISOString() }
        : r
    );
    setPersonalRecipes(updated);
    localStorage.setItem('personalRecipes', JSON.stringify(updated));
    setShowAddNote(false);
    setNoteText('');
    setNotePhoto('');
    addNotification('Nota guardada', 'success');
  };

  // Alternar tag dietético
  const toggleDietaryTag = (tagId) => {
    setDietaryTags(prev =>
      prev.includes(tagId)
        ? prev.filter(t => t !== tagId)
        : [...prev, tagId]
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-rosa title-miha">
          🍳 Cocina con Miha
        </h2>
        <div className="flex gap-2">
          <button
            onClick={() => setShowPersonalRecipes(!showPersonalRecipes)}
            className={`px-4 py-2 rounded-full font-medium transition-all card-hover ${
              showPersonalRecipes
                ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A]'
                : 'bg-[#1a1a2e] border border-lilac text-gray-300 hover:bg-[#2a1a3e]'
            }`}
          >
            📒 Mi Recetario ({personalRecipes.length})
          </button>
        </div>
      </div>

      {/* Modo: Recetario personal */}
      {showPersonalRecipes ? (
        <PersonalRecipesSection
          personalRecipes={personalRecipes}
          onAddNote={addNoteToRecipe}
          onRemoveNote={() => {}}
          showAddNote={showAddNote}
          setShowAddNote={setShowAddNote}
          noteText={noteText}
          setNoteText={setNoteText}
          notePhoto={notePhoto}
          setNotePhoto={setNotePhoto}
        />
      ) : (
        <>
          {/* Nevera virtual - Ingredientes */}
          <div className="bg-gradient-to-br from-[#1a1a2e]/50 to-[#2a1a3e]/50 border border-lilac/20 rounded-2xl p-6">
            <h3 className="text-lg font-bold text-lilac mb-4">
              🛒 Mi Nevera Virtual
            </h3>
            
            {/* Input de ingredientes con autocompletado */}
            <div className="relative mb-4">
              <input
                type="text"
                value={ingredientInput}
                onChange={(e) => setIngredientInput(e.target.value)}
                onKeyPress={handleIngredientKeyPress}
                placeholder="Añade ingredientes... (ej: pollo, arroz, tomate)"
                className="w-full px-4 py-3 bg-[#0F0A1A] border-2 border-lilac/30 rounded-xl text-white focus:outline-none focus:border-mint transition-all"
              />
              
              {/* Autocompletado */}
              {filteredIngredients.length > 0 && (
                <div className="absolute top-full left-0 right-0 bg-[#1a1a2e] border border-lilac/30 rounded-xl z-10 max-h-40 overflow-y-auto">
                  {filteredIngredients.map((ingredient) => (
                    <button
                      key={ingredient}
                      onClick={() => addIngredient(ingredient)}
                      className="w-full px-4 py-2 text-left text-gray-300 hover:bg-[#2a1a3e] hover:text-white transition-all"
                    >
                      {ingredient}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Ingredientes añadidos */}
            <div className="flex flex-wrap gap-2 mb-4">
              {ingredients.map((ingredient) => (
                <motion.div
                  key={ingredient}
                  className="flex items-center gap-2 px-3 py-1 bg-gradient-to-r from-mint/20 to-lilac/20 border border-mint/30 rounded-full"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                >
                  <span className="text-sm text-white">{ingredient}</span>
                  <button
                    onClick={() => removeIngredient(ingredient)}
                    className="text-gray-400 hover:text-rosa transition-colors"
                  >
                    ✕
                  </button>
                </motion.div>
              ))}
            </div>

            {/* Tags dietéticos */}
            <div className="mb-4">
              <p className="text-sm text-gray-400 mb-2">Preferencias dietéticas:</p>
              <div className="flex flex-wrap gap-2">
                {DIETARY_TAGS.map((tag) => (
                  <button
                    key={tag.id}
                    onClick={() => toggleDietaryTag(tag.id)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-all card-hover ${
                      dietaryTags.includes(tag.id)
                        ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A]'
                        : 'bg-[#0F0A1A] border border-lilac text-gray-400 hover:border-mint hover:text-mint'
                    }`}
                  >
                    {tag.emoji} {tag.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Botones de acción */}
            <div className="flex gap-3">
              <button
                onClick={searchRecipes}
                disabled={loading || ingredients.length === 0}
                className="flex-1 px-6 py-3 bg-gradient-to-r from-mint to-lilac text-[#0F0A1A] rounded-xl font-bold hover:shadow-[0_0_15px_rgba(127,239,189,0.5)] transition-all card-hover disabled:opacity-50"
              >
                {loading ? '🔍 Buscando...' : '🔍 Buscar recetas'}
              </button>
              <button
                onClick={mihaDecide}
                disabled={loading}
                className="flex-1 px-6 py-3 bg-gradient-to-r from-rosa to-pink-400 text-[#0F0A1A] rounded-xl font-bold hover:shadow-[0_0_15px_rgba(244,114,182,0.5)] transition-all card-hover disabled:opacity-50"
                title="Miha decide por ti"
              >
                🎲 Miha decide
              </button>
            </div>
          </div>

          {/* Resultados de búsqueda */}
          <div>
            <h3 className="text-lg font-bold text-lilac mb-3">
              {searchResults.length > 0 ? 'Recetas encontradas' : 'Busca recetas con tus ingredientes'}
            </h3>
            
            {loading ? (
              <div className="text-center py-8">
                <div className="w-12 h-12 border-4 border-mint border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-gray-300">Miha está buscando recetas...</p>
              </div>
            ) : searchResults.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {searchResults.map((recipe) => (
                  <RecipeCard
                    key={recipe.id}
                    recipe={recipe}
                    onViewDetails={() => viewRecipeDetails(recipe.id)}
                    onSave={() => saveToPersonalRecipes(recipe)}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-gray-400">
                  Añade ingredientes a tu nevera y busca recetas deliciosas
                </p>
              </div>
            )}
          </div>
        </>
      )}

      {/* Modal de detalles de receta */}
      <AnimatePresence>
        {showRecipeDetails && selectedRecipe && (
          <RecipeDetailsModal
            recipe={selectedRecipe}
            onClose={() => setShowRecipeDetails(false)}
            onSave={() => saveToPersonalRecipes(selectedRecipe)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * RecipeCard - Tarjeta de receta con portada de cristal
 */
function RecipeCard({ recipe, onViewDetails, onSave }) {
  const matchPercent = getIngredientMatchPercentage(recipe);

  return (
    <motion.div
      className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-lilac/20 rounded-xl overflow-hidden card-hover"
      whileHover={{ scale: 1.03, y: -3 }}
      whileTap={{ scale: 0.98 }}
    >
      {/* Portada */}
      {recipe.image ? (
        <img
          src={recipe.image}
          alt={recipe.title}
          className="w-full h-32 object-cover border-b-2 border-lilac/20"
        />
      ) : (
        <div className="w-full h-32 bg-gradient-to-br from-lilac/20 to-rosa/20 flex items-center justify-center">
          <span className="text-3xl">🍽️</span>
        </div>
      )}

      <div className="p-3">
        <h4 className="text-sm font-bold text-white truncate mb-2">
          {recipe.title}
        </h4>

        {/* Porcentaje de ingredientes */}
        <div className="flex items-center gap-2 mb-2">
          <div className="flex-1 h-2 bg-[#0F0A1A] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-mint to-rosa transition-all"
              style={{ width: `${matchPercent}%` }}
            />
          </div>
          <span className="text-xs text-gray-400">{matchPercent}%</span>
        </div>

        {/* Ingredientes usados/missing */}
        <div className="flex gap-2 text-xs text-gray-400 mb-2">
          <span>✅ {recipe.usedIngredientCount || 0}</span>
          <span>❌ {recipe.missedIngredientCount || 0}</span>
        </div>

        {/* Botones */}
        <div className="flex gap-2">
          <button
            onClick={onViewDetails}
            className="flex-1 px-2 py-1 bg-[#0F0A1A] border border-lilac/30 text-gray-300 rounded-lg hover:bg-[#2a1a3e] hover:text-mint transition-all text-xs card-hover"
          >
            Ver detalles
          </button>
          <button
            onClick={onSave}
            className="px-2 py-1 bg-rosa/20 border border-rosa/30 text-rosa rounded-lg hover:bg-rosa/30 transition-all card-hover"
            title="Guardar en recetario"
          >
            💾
          </button>
        </div>
      </div>
    </motion.div>
  );
}

/**
 * RecipeDetailsModal - Modal con detalles completos de la receta
 */
function RecipeDetailsModal({ recipe, onClose, onSave }) {
  return (
    <motion.div
      className="fixed inset-0 bg-black/80 flex items-center justify-center z-[9999] overflow-y-auto"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-mint rounded-3xl max-w-4xl w-full mx-4 my-8 overflow-hidden"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.8, opacity: 0 }}
        transition={{ type: 'spring', damping: 15 }}
      >
        {/* Banner */}
        {recipe.image && (
          <img
            src={recipe.image}
            alt={recipe.title}
            className="w-full h-48 object-cover border-b-2 border-lilac/20"
          />
        )}

        <div className="p-6">
          <div className="flex justify-between items-start mb-4">
            <h2 className="text-2xl font-bold text-rosa">
              {recipe.title}
            </h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-mint transition-colors"
            >
              ✕
            </button>
          </div>

          {/* Info rápida */}
          <div className="flex gap-4 text-sm text-gray-300 mb-4">
            {recipe.readyInMinutes && (
              <span>⏱️ {formatRecipeTime(recipe)}</span>
            )}
            {recipe.servings && (
              <span>👥 {recipe.servings} personas</span>
            )}
            <span>⭐ {getRecipeDifficulty(recipe)}</span>
            {recipe.healthScore && (
              <span>💚 Salud: {recipe.healthScore}/100</span>
            )}
          </div>

          {/* Ingredientes */}
          {recipe.ingredients && (
            <div className="mb-4">
              <h3 className="text-lg font-bold text-lilac mb-2">Ingredientes</h3>
              <div className="space-y-1">
                {recipe.ingredients.map((ing, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-gray-300">
                    <span className="w-2 h-2 bg-mint rounded-full"></span>
                    <span dangerouslySetInnerHTML={{ __html: sanitizeHtml(ing.original || `${ing.amount?.metric?.value || ''} ${ing.name}`) }} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Instrucciones */}
          {recipe.steps && recipe.steps.length > 0 && (
            <div className="mb-4">
              <h3 className="text-lg font-bold text-lilac mb-2">Instrucciones</h3>
              <div className="space-y-3">
                {recipe.steps.map((step) => (
                  <div key={step.number} className="flex gap-3">
                    <span className="w-6 h-6 bg-mint/20 border border-mint/30 rounded-full flex items-center justify-center text-xs text-mint flex-shrink-0">
                      {step.number}
                    </span>
                    <p className="text-sm text-gray-300" dangerouslySetInnerHTML={{ __html: sanitizeHtml(step.step) }} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Botón de guardar */}
          <div className="mt-6">
            <button
              onClick={onSave}
              className="w-full px-6 py-3 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-xl font-bold hover:shadow-[0_0_15px_rgba(244,114,182,0.5)] transition-all card-hover"
            >
              💾 Guardar en mi recetario
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/**
 * PersonalRecipesSection - Sección del recetario personal
 */
function PersonalRecipesSection({
  personalRecipes,
  onAddNote,
  showAddNote,
  setShowAddNote,
  noteText,
  setNoteText,
  notePhoto,
  setNotePhoto,
}) {
  const [selectedRecipe, setSelectedRecipe] = useState(null);

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-bold text-lilac mb-4">
        📒 Mi Recetario Personal ({personalRecipes.length} recetas)
      </h3>

      {personalRecipes.length === 0 ? (
        <div className="text-center py-8">
          <p className="text-gray-400">
            Aún no tienes recetas guardadas. ¡Busca y guarda tus favoritas!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {personalRecipes.map((recipe) => (
            <motion.div
              key={recipe.id}
              className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-lilac/20 rounded-xl overflow-hidden card-hover"
              whileHover={{ scale: 1.03, y: -3 }}
            >
              {recipe.image && (
                <img
                  src={recipe.image}
                  alt={recipe.title}
                  className="w-full h-24 object-cover border-b-2 border-lilac/20"
                />
              )}

              <div className="p-3">
                <h4 className="text-sm font-bold text-white truncate mb-2">
                  {recipe.title}
                </h4>

                {recipe.notes && (
                  <p className="text-xs text-gray-400 mb-2 line-clamp-2">
                    {recipe.notes}
                  </p>
                )}

                {recipe.photo && (
                  <img
                    src={recipe.photo}
                    alt="Foto del plato"
                    className="w-full h-16 object-cover rounded-lg mb-2 border border-lilac/20"
                  />
                )}

                <button
                  onClick={() => setSelectedRecipe(recipe)}
                  className="w-full px-2 py-1 bg-[#0F0A1A] border border-lilac/30 text-gray-300 rounded-lg hover:bg-[#2a1a3e] hover:text-mint transition-all text-xs card-hover"
                >
                  {recipe.notes || recipe.photo ? 'Ver notas' : 'Añadir nota'}
                </button>
              </div>

              {/* Modal de notas */}
              <AnimatePresence>
                {selectedRecipe?.id === recipe.id && (
                  <motion.div
                    className="fixed inset-0 bg-black/80 flex items-center justify-center z-[9999]"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <motion.div
                      className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-rosa rounded-2xl p-6 max-w-md w-full mx-4"
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.8, opacity: 0 }}
                      transition={{ type: 'spring', damping: 15 }}
                    >
                      <h3 className="text-xl font-bold text-rosa mb-4">
                        📝 Notas de {recipe.title}
                      </h3>

                      <textarea
                        value={noteText || recipe.notes || ''}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="Añade tus notas sobre esta receta..."
                        className="w-full px-3 py-2 bg-[#0F0A1A] border border-lilac rounded-lg text-white focus:outline-none focus:border-mint transition-colors resize-none"
                        rows="4"
                      />

                      <div className="mt-3">
                        <label className="block text-sm text-gray-300 mb-1">
                          Foto del plato (URL)
                        </label>
                        <input
                          type="url"
                          value={notePhoto || recipe.photo || ''}
                          onChange={(e) => setNotePhoto(e.target.value)}
                          placeholder="https://..."
                          className="w-full px-3 py-2 bg-[#0F0A1A] border border-lilac rounded-lg text-white focus:outline-none focus:border-mint transition-colors"
                        />
                      </div>

                      <div className="flex gap-3 mt-4">
                        <button
                          onClick={() => {
                            onAddNote(recipe.id, noteText, notePhoto);
                            setSelectedRecipe(null);
                          }}
                          className="flex-1 px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0_15px_rgba(244,114,182,0.5)] transition-all"
                        >
                          Guardar
                        </button>
                        <button
                          onClick={() => setSelectedRecipe(null)}
                          className="flex-1 px-4 py-2 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-lg hover:bg-[#2a1a3e] transition-all"
                        >
                          Cancelar
                        </button>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
