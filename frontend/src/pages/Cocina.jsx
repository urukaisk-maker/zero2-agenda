import React, { useState, useEffect, useRef } from 'react';
import { format, startOfWeek, eachDayOfInterval, addDays } from 'date-fns';
import { es } from 'date-fns/locale';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { sanitizeHtml } from '../lib/sanitize';
import KitchenDashboard from '../components/KitchenDashboard';
import { useAuth } from '../contexts/AuthContext';
import MihaPet, { useMiha } from '../components/MihaPet';
import logger from '../lib/logger';

// Datos mock de ejemplo
const MOCK_RECIPE = {
  id: 9999,
  title: 'Tortilla de patatas',
  image: 'https://img.spoonacular.com/recipes/9999-312x231.jpg',
  readyInMinutes: 30,
  summary: 'Clásica tortilla española de patatas y cebolla.',
  extendedIngredients: [
    { name: 'patatas', amount: 4, unit: 'unidades' },
    { name: 'huevos', amount: 3, unit: 'unidades' },
    { name: 'cebolla', amount: 1, unit: 'unidad' },
    { name: 'aceite de oliva', amount: 100, unit: 'ml' },
    { name: 'sal', amount: 1, unit: 'cucharadita' },
  ],
  instructions: '1. Pela las patatas y córtalas en rodajas finas. 2. Pica la cebolla y sofríe en una sartén con aceite. 3. Añade las patatas y cocina hasta que estén tiernas. 4. Bate los huevos en un bol y añade las patatas y cebolla. 5. Vierte la mezcla en una sartén caliente y cocina a fuego medio hasta que cuaje. 6. Voltea la tortilla y cocina el otro lado. 7. Sirve caliente.',
};

// Frases divertidas de Miha mientras cocina
const COOKING_PHRASES = [
  '¡Casi listo, Darling! 🔥',
  '¡El aroma es increíble! 🍳',
  '¡Un momentico más! ⏳',
  '¡Esto huele delicioso! 💖',
  '¡Así se hace! ✨',
  '¡Cuidado con el fuego! 🔥',
  '¡La sartén está caliente! ⚡',
  '¡Casi termina! 🕐',
];

export default function Cocina() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [mealPlan, setMealPlan] = useState({});
  const [cookingSteps, setCookingSteps] = useState([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isCooking, setIsCooking] = useState(false);
  const [cookingTimer, setCookingTimer] = useState(0);
  const [translatedInstructions, setTranslatedInstructions] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [typedText, setTypedText] = useState('');
  const speechSynthesisRef = useRef(null);
  const miha = useMiha();

  // Cargar plan de comidas desde Supabase
  useEffect(() => {
    if (user) {
      loadMealPlan();
    }
  }, [user]);

  // Cargar plan de comidas
  const loadMealPlan = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('meal_plan')
        .select('*')
        .eq('user_id', user.id);

      if (error) throw error;

      const planMap = {};
      data?.forEach(item => {
        planMap[item.day] = item.recipe_id;
      });
      setMealPlan(planMap);
    } catch (error) {
      logger.error('Error cargando plan de comidas:', error);
    }
  };

  // Buscar recetas (Spoonacular si hay API key, si no TheMealDB gratuita)
  const searchRecipes = async () => {
    if (!searchQuery.trim()) return;
    setLoading(true);
    miha.setCooking('¡Deja que Miha revuelva la olla! 🍳');

    try {
      const apiKey = import.meta.env.VITE_SPOONACULAR_API_KEY;
      if (apiKey && apiKey !== 'YOUR_API_KEY') {
        const response = await fetch(
          `https://api.spoonacular.com/recipes/complexSearch?query=${encodeURIComponent(searchQuery)}&apiKey=${apiKey}&number=12`
        );
        if (!response.ok) throw new Error('Error en la búsqueda');
        const data = await response.json();
        if (data.results && data.results.length > 0) {
          setRecipes(data.results);
          return;
        }
      }

      // API gratuita TheMealDB (sin API key requerida)
      const mealRes = await fetch(
        `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(searchQuery)}`
      );
      if (mealRes.ok) {
        const mealData = await mealRes.json();
        if (mealData.meals && mealData.meals.length > 0) {
          setRecipes(
            mealData.meals.slice(0, 12).map((meal) => ({
              id: meal.idMeal,
              title: meal.strMeal,
              image: meal.strMealThumb,
              source: 'themealdb',
              rawMeal: meal,
            }))
          );
          return;
        }
      }

      setRecipes([MOCK_RECIPE]);
    } catch (error) {
      logger.error('Error buscando recetas:', error);
      setRecipes([MOCK_RECIPE]);
    } finally {
      setLoading(false);
      miha.setIdle();
    }
  };

  // Convertir receta de TheMealDB al formato interno
  const mapMealDbToRecipe = (meal) => {
    const extendedIngredients = [];
    for (let i = 1; i <= 20; i++) {
      const ing = meal[`strIngredient${i}`];
      const measure = meal[`strMeasure${i}`];
      if (ing && ing.trim()) {
        extendedIngredients.push({
          name: ing.trim(),
          amount: measure ? measure.trim() : '',
          unit: '',
        });
      }
    }
    return {
      id: meal.idMeal,
      title: meal.strMeal,
      image: meal.strMealThumb,
      readyInMinutes: 30,
      summary: `${meal.strCategory || 'Receta'} · ${meal.strArea || 'Internacional'}`,
      extendedIngredients,
      instructions: meal.strInstructions || '',
    };
  };

  // Obtener detalles de receta
  const getRecipeDetails = async (recipeId) => {
    setLoading(true);
    try {
      const localFound = recipes.find((r) => String(r.id) === String(recipeId));
      if (localFound?.rawMeal) {
        setSelectedRecipe(mapMealDbToRecipe(localFound.rawMeal));
        setShowDetailModal(true);
        setTranslatedInstructions('');
        return;
      }

      const apiKey = import.meta.env.VITE_SPOONACULAR_API_KEY;
      if (apiKey && apiKey !== 'YOUR_API_KEY') {
        const response = await fetch(
          `https://api.spoonacular.com/recipes/${recipeId}/information?apiKey=${apiKey}`
        );
        if (response.ok) {
          const data = await response.json();
          setSelectedRecipe(data);
          setShowDetailModal(true);
          setTranslatedInstructions('');
          return;
        }
      }

      const mealRes = await fetch(
        `https://www.themealdb.com/api/json/v1/1/lookup.php?i=${encodeURIComponent(recipeId)}`
      );
      if (mealRes.ok) {
        const mealData = await mealRes.json();
        if (mealData.meals?.[0]) {
          setSelectedRecipe(mapMealDbToRecipe(mealData.meals[0]));
          setShowDetailModal(true);
          setTranslatedInstructions('');
          return;
        }
      }

      setSelectedRecipe(MOCK_RECIPE);
      setShowDetailModal(true);
      setTranslatedInstructions('');
    } catch (error) {
      logger.error('Error obteniendo detalles:', error);
      setSelectedRecipe(MOCK_RECIPE);
      setShowDetailModal(true);
      setTranslatedInstructions('');
    } finally {
      setLoading(false);
    }
  };

  // Traducir instrucciones con LibreTranslate (con efecto de escritura)
  const translateInstructions = async () => {
    if (!selectedRecipe?.instructions) return;
    setIsTranslating(true);
    miha.setCooking('¡Traduciendo con magia! ✨');

    try {
      const libreTranslateUrl = import.meta.env.VITE_LIBRETRANSLATE_URL || 'https://libretranslate.com';

      const response = await fetch(`${libreTranslateUrl}/translate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          q: selectedRecipe.instructions,
          source: 'en',
          target: 'es',
          format: 'text'
        })
      });

      if (!response.ok) throw new Error('Error en la traducción');

      const data = await response.json();
      const translated = data.translatedText;

      // Efecto de escritura letra por letra
      setIsTyping(true);
      setTypedText('');

      let i = 0;
      const interval = setInterval(() => {
        if (i < translated.length) {
          setTypedText(prev => prev + translated.charAt(i));
          i++;
        } else {
          clearInterval(interval);
          setIsTyping(false);
          setTranslatedInstructions(translated);
          miha.setHappy('¡Traducido, Darling! 🌸');
        }
      }, 20);

      // Sonido de chispas (Web Audio API)
      try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        oscillator.frequency.value = 880;
        gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
        oscillator.start();
        oscillator.stop(audioContext.currentTime + 0.5);
      } catch (e) {
        logger.info('Web Audio no disponible');
      }
    } catch (error) {
      logger.error('Error traduciendo:', error);
      setTranslatedInstructions(selectedRecipe.instructions);
      miha.setConcerned('Error en la traducción...');
    } finally {
      setIsTranslating(false);
    }
  };

  // Iniciar cocina con temporizador y lectura de pasos
  const startCooking = () => {
    if (!selectedRecipe) return;

    const steps = selectedRecipe.instructions
      .split(/\d+\.\s/)
      .filter(step => step.trim())
      .map(step => step.trim());

    setCookingSteps(steps);
    setCurrentStep(0);
    setIsCooking(true);
    setCookingTimer(0);
    setTranslatedInstructions('');
    miha.setCooking('¡Vamos a cocinar! 🔥');

    if (steps.length > 0) {
      speakText(steps[0]);
    }
  };

  // Avanzar al siguiente paso
  const nextStep = () => {
    if (currentStep < cookingSteps.length - 1) {
      const nextStepNum = currentStep + 1;
      setCurrentStep(nextStepNum);
      speakText(cookingSteps[nextStepNum]);
      miha.setCooking(COOKING_PHRASES[Math.floor(Math.random() * COOKING_PHRASES.length)]);
    } else {
      setIsCooking(false);
      speakText('¡Buen trabajo, Darling! Has completado la receta.');
      miha.setHappy('¡Excelente trabajo! 💖');
    }
  };

  // Función para hablar con Web Speech API
  const speakText = (text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;
      utterance.pitch = 1.2;
      utterance.volume = 0.8;
      window.speechSynthesis.speak(utterance);
    }
  };

  // Drag & Drop para planificador
  const handleDragStart = (e, recipeId) => {
    e.dataTransfer.setData('recipeId', recipeId);
  };

  const handleDrop = async (e, day) => {
    e.preventDefault();
    const recipeId = e.dataTransfer.getData('recipeId');

    if (!user) return;

    try {
      await supabase
        .from('meal_plan')
        .delete()
        .eq('user_id', user.id)
        .eq('day', day);

      const { error } = await supabase
        .from('meal_plan')
        .insert({
          user_id: user.id,
          day: day,
          recipe_id: parseInt(recipeId),
          created_at: new Date().toISOString()
        });

      if (error) throw error;

      setMealPlan(prev => ({ ...prev, [day]: parseInt(recipeId) }));
      miha.setHappy('¡Receta planificada! 📅');
    } catch (error) {
      logger.error('Error guardando plan:', error);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  // Obtener días de la semana
  const getWeekDays = () => {
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end: addDays(start, 6) });
  };

  // Formatear tiempo
  const formatTime = (minutes) => {
    if (!minutes) return 'N/A';
    return `${minutes} min`;
  };

  // Limpiar receta seleccionada
  const closeDetailModal = () => {
    setShowDetailModal(false);
    setSelectedRecipe(null);
    setTranslatedInstructions('');
    if (speechSynthesisRef.current) {
      window.speechSynthesis.cancel();
    }
  };

  // Temporizador de cocción
  useEffect(() => {
    let interval = null;
    if (isCooking && cookingTimer > 0) {
      interval = setInterval(() => {
        setCookingTimer(prev => prev - 1);
      }, 1000);
    } else if (isCooking && cookingTimer === 0 && cookingSteps.length > 0) {
      clearInterval(interval);
      // Miha dice frases divertidas ocasionalmente
      const phraseInterval = setInterval(() => {
        miha.setCooking(COOKING_PHRASES[Math.floor(Math.random() * COOKING_PHRASES.length)]);
      }, 15000);
      return () => clearInterval(phraseInterval);
    }
    return () => clearInterval(interval);
  }, [isCooking, cookingTimer, cookingSteps, miha]);

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Fondo de acuarela de cocina cálida */}
      <div className="fixed inset-0 z-0">
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="kitchenGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0F0A1A" />
              <stop offset="50%" stopColor="#1a0a2e" />
              <stop offset="100%" stopColor="#0F0A1A" />
            </linearGradient>
            <radialGradient id="warmGlow" cx="50%" cy="30%" r="50%">
              <stop offset="0%" stopColor="#7FEFBD" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#0F0A1A" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="100%" height="100%" fill="url(#kitchenGradient)" />
          <rect width="100%" height="100%" fill="url(#warmGlow)" />

          {/* Elementos decorativos de acuarela */}
          <circle cx="20%" cy="30%" r="120" fill="#C084FC" opacity="0.05" />
          <circle cx="80%" cy="70%" r="100" fill="#F472B6" opacity="0.05" />
          <circle cx="50%" cy="50%" r="150" fill="#7FEFBD" opacity="0.03" />

          {/* Líneas de acuarela */}
          <path d="M0 600 Q300 550 600 600 T1200 600" stroke="#C084FC" strokeWidth="1" opacity="0.1" fill="none" />
          <path d="M0 650 Q300 600 600 650 T1200 650" stroke="#F472B6" strokeWidth="1" opacity="0.08" fill="none" />
        </svg>
      </div>

      <div className="relative z-10 max-w-6xl mx-auto p-4">
        {/* Buscador de recetas con borde de encaje y lupa animada */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-rosa mb-6 title-miha">
            🍳 Cocina con Miha
          </h1>

          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && searchRecipes()}
              placeholder="Buscar recetas... (ej: tortilla, pasta, sushi)"
              className="w-full px-6 py-4 bg-[#1a1a2e]/50 border-2 border-lilac/30 rounded-2xl text-gray-200 focus:outline-none focus:border-mint transition-all text-lg backdrop-blur-sm bg-clip-padding"
            />

            {/* Lupa animada */}
            <motion.button
              onClick={searchRecipes}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 w-10 h-10 bg-gradient-to-r from-mint to-lilac rounded-full flex items-center justify-center text-[#0F0A1A] font-bold shadow-[0_0_10px_rgba(127,239,189,0.3)] card-hover"
              whileHover={{ scale: 1.1, rotate: 15 }}
              whileTap={{ scale: 0.9 }}
              animate={{ x: [0, 2, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              🔍
            </motion.button>

            {/* Borde de encaje decorativo */}
            <div className="absolute -inset-0.5 rounded-2xl border border-mint/20 pointer-events-none opacity-50"></div>
          </div>
        </div>

        {/* Miha removiendo mientras carga */}
        {loading ? (
          <motion.div
            className="flex flex-col items-center justify-center py-16"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <MihaPet mood="cooking" showMessage={true} />
            </motion.div>
            <motion.p
              className="text-lilac mt-4 text-lg"
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              Miha está removiendo la olla...
            </motion.p>
          </motion.div>
        ) : (
          <motion.div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            {recipes.map(recipe => (
              <motion.div
                key={recipe.id}
                className="recipe-card-wrapper"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.random() * 0.3 }}
              >
                {/* Marco de recetario vintage */}
                <div className="relative bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-mint/30 rounded-2xl overflow-hidden transition-all duration-300 card-hover group">
                  {/* Esquinas decorativas */}
                  <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-lilac rounded-tl-2xl"></div>
                  <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-lilac rounded-tr-2xl"></div>
                  <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-lilac rounded-bl-2xl"></div>
                  <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-lilac rounded-br-2xl"></div>

                  {/* Brillo dorado */}
                  <div className="absolute inset-0 bg-gradient-to-br from-mint/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

                  <img
                    src={recipe.image || 'https://via.placeholder.com/300x200'}
                    alt={recipe.title}
                    className="w-full h-40 object-cover"
                  />
                  <div className="p-4">
                    <h3 className="text-lg font-bold text-rosa mb-2 line-clamp-1">
                      {recipe.title}
                    </h3>
                    <p className="text-sm text-gray-300 mb-3">
                      ⏱️ {formatTime(recipe.readyInMinutes)}
                    </p>
                    <div className="flex gap-2">
                      <motion.button
                        onClick={() => getRecipeDetails(recipe.id)}
                        className="flex-1 px-3 py-1 bg-lilac text-white text-sm rounded-lg hover:bg-lilac/80 transition-colors card-hover"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        Ver detalles
                      </motion.button>
                      <motion.button
                        onClick={() => handleDrop({ preventDefault: () => {}, dataTransfer: { getData: () => recipe.id } }, 'lunes')}
                        className="flex-1 px-3 py-1 bg-mint text-[#0F0A1A] text-sm rounded-lg font-bold hover:bg-mint/80 transition-colors card-hover"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        + Plan
                      </motion.button>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}

        {/* Planificador de comidas semanal - mantel de cuadros */}
        <div className="bg-gradient-to-br from-[#1a1a2e]/50 to-[#2a1a3e]/50 border-2 border-mint/20 rounded-2xl p-6 mb-8 backdrop-blur-sm">
          <h2 className="text-xl font-bold text-rosa mb-4 title-miha">
            📅 Planificador de comidas semanal
          </h2>
          <p className="text-gray-300 text-sm mb-4">
            Arrastra recetas desde los resultados a los días de la semana
          </p>

          {/* Mantel de cuadros */}
          <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
            {getWeekDays().map((day, index) => {
              const dayName = format(day, 'EEEE', { locale: es });
              const dayNum = format(day, 'd');
              const recipeId = mealPlan[dayName];
              const recipe = recipes.find(r => r.id === recipeId);

              return (
                <motion.div
                  key={index}
                  onDrop={(e) => handleDrop(e, dayName)}
                  onDragOver={handleDragOver}
                  className="relative bg-[#0F0A1A]/30 border-2 border-dashed border-lilac/30 rounded-xl p-3 min-h-[120px] transition-all duration-300 card-hover"
                  whileHover={{ scale: 1.02, borderColor: '#F472B6' }}
                >
                  {/* Platos dibujados para cada día */}
                  <div className="absolute top-1 right-1 text-xs opacity-30">
                    {dayName === 'lunes' && '🍜'}
                    {dayName === 'martes' && '🍝'}
                    {dayName === 'miércoles' && '🍲'}
                    {dayName === 'jueves' && '🍱'}
                    {dayName === 'viernes' && '🍕'}
                    {dayName === 'sábado' && '🍗'}
                    {dayName === 'domingo' && '🍲'}
                  </div>

                  <div className="text-center mb-2">
                    <div className="text-xs text-lilac font-bold">
                      {dayName.charAt(0).toUpperCase() + dayName.slice(1)}
                    </div>
                    <div className="text-sm text-gray-400">
                      {dayNum}
                    </div>
                  </div>

                  {recipe ? (
                    <motion.div
                      className="text-center"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                    >
                      <div className="text-xs text-rosa font-medium truncate">
                        {recipe.title}
                      </div>
                    </motion.div>
                  ) : (
                    <div className="text-center text-gray-500 text-xs">
                      Sin receta
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Temporizador de cocción - reloj de arena */}
        {isCooking && (
          <motion.div
            className="fixed bottom-4 left-4 z-50 bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-mint rounded-xl p-4 shadow-[0_0_20px_rgba(127,239,189,0.3)]"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', damping: 15 }}
          >
            <div className="text-center">
              <div className="flex items-center justify-center gap-2 mb-2">
                <span className="text-2xl">⏳</span>
                <span className="font-bold text-mint">Cocinando...</span>
              </div>

              {/* Reloj de arena animado */}
              <div className="relative w-16 h-20 mx-auto mb-3">
                <div className="absolute inset-0 border-2 border-lilac rounded-full transform rotate-45"></div>

                {cookingTimer > 0 && (
                  <>
                    <motion.div
                      className="absolute top-1/2 left-1/2 w-1 h-5 bg-rosa-400 rounded-full"
                      animate={{
                        x: [0, -3, 3, 0],
                        y: [0, 8, 16, 24],
                        opacity: [0.7, 0.4, 0.1, 0],
                      }}
                      transition={{ duration: 1, repeat: Infinity }}
                    />
                    <motion.div
                      className="absolute top-1/2 left-1/2 w-1 h-5 bg-rosa-400 rounded-full"
                      animate={{
                        x: [0, 3, -3, 0],
                        y: [0, 8, 16, 24],
                        opacity: [0.7, 0.4, 0.1, 0],
                      }}
                      transition={{ duration: 1, repeat: Infinity, delay: 0.3 }}
                    />
                  </>
                )}

                <div className="absolute inset-0 flex items-center justify-center text-sm font-bold text-white">
                  {Math.floor(cookingTimer / 60)}:{(cookingTimer % 60).toString().padStart(2, '0')}
                </div>
              </div>

              {/* Miha sentado esperando */}
              <div className="mb-2">
                <MihaPet mood="cooking" showMessage={true} />
              </div>

              <motion.button
                onClick={() => setIsCooking(false)}
                className="px-3 py-1 bg-rosa text-white text-xs rounded-lg hover:bg-rosa/80 transition-all card-hover"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                Detener
              </motion.button>
            </div>
          </motion.div>
        )}

        {/* Modal de detalle de receta */}
        {showDetailModal && selectedRecipe && (
          <motion.div
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-[9999] p-4 overflow-y-auto"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-mint rounded-2xl max-w-4xl w-full mx-4 my-8 max-h-[90vh] overflow-y-auto"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: 'spring', damping: 15 }}
            >
              <div className="p-6">
                {/* Header */}
                <div className="flex justify-between items-start mb-4">
                  <h2 className="text-2xl font-bold text-rosa title-miha">
                    {selectedRecipe.title}
                  </h2>
                  <motion.button
                    onClick={closeDetailModal}
                    className="text-gray-400 hover:text-rosa text-2xl"
                    whileHover={{ scale: 1.2, rotate: 90 }}
                  >
                    ✕
                  </motion.button>
                </div>

                {/* Imagen y tiempo */}
                <div className="flex gap-4 mb-6">
                  <img
                    src={selectedRecipe.image || 'https://via.placeholder.com/200x150'}
                    alt={selectedRecipe.title}
                    className="w-32 h-24 object-cover rounded-lg border-2 border-lilac"
                  />
                  <div>
                    <p className="text-gray-300">⏱️ {formatTime(selectedRecipe.readyInMinutes)}</p>
                    {selectedRecipe.summary && (
                      <p
                        className="text-sm text-gray-400 mt-2 max-w-md"
                        dangerouslySetInnerHTML={{ __html: sanitizeHtml(selectedRecipe.summary?.substring(0, 150) || '') + '…' }}
                      />
                    )}
                  </div>
                </div>

                {/* Ingredientes con checkboxes de tachado elegante */}
                <div className="mb-6">
                  <h3 className="text-lg font-bold text-lilac mb-3">Ingredientes</h3>
                  <div className="space-y-2">
                    {selectedRecipe.extendedIngredients?.map((ingredient, index) => (
                      <motion.label
                        key={index}
                        className="flex items-center gap-3 cursor-pointer group"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.1 }}
                      >
                        <input
                          type="checkbox"
                          className="w-4 h-4 text-mint bg-[#0f0f23] border-lilac rounded focus:ring-mint cursor-pointer"
                        />
                        <span className="text-gray-300 group-hover:line-through transition-all">
                          {ingredient.amount} {ingredient.unit} {ingredient.name}
                        </span>
                      </motion.label>
                    ))}
                  </div>
                </div>

                {/* Instrucciones con pasos numerados en círculos de colores */}
                <div className="mb-6">
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="text-lg font-bold text-lilac">Instrucciones</h3>

                    {/* Botón varita mágica */}
                    <motion.button
                      onClick={translateInstructions}
                      disabled={isTranslating || isTyping}
                      className="px-3 py-1 bg-gradient-to-r from-mint to-lilac text-[#0F0A1A] text-sm rounded-full hover:shadow-[0_0_10px_rgba(127,239,189,0.5)] transition-all flex items-center gap-1 disabled:opacity-50"
                      whileHover={{ scale: 1.1, rotate: 15 }}
                      whileTap={{ scale: 0.9 }}
                      title="Traducir con Miha"
                    >
                      <span className="text-lg">
                        {isTranslating ? '🔄' : isTyping ? '✍️' : '✨'}
                      </span>
                      {isTranslating ? 'Traduciendo...' : isTyping ? 'Escribiendo...' : 'Traducir con Miha'}
                    </motion.button>
                  </div>

                  <div className="bg-[#0f0f23]/50 rounded-lg p-4">
                    {isTyping ? (
                      <motion.p
                        className="text-gray-300 whitespace-pre-line font-caveat text-lg"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                      >
                        {typedText}
                      </motion.p>
                    ) : (
                      <div className="space-y-3">
                        {(translatedInstructions || selectedRecipe.instructions)
                          .split(/\d+\.\s/)
                          .filter(step => step.trim())
                          .map((step, index) => (
                            <motion.div
                              key={index}
                              className="flex gap-3"
                              initial={{ opacity: 0, x: -20 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: index * 0.1 }}
                            >
                              {/* Círculo de color con número */}
                              <div className="flex-shrink-0 w-7 h-7 rounded-full bg-gradient-to-r from-mint to-lilac flex items-center justify-center text-[#0F0A1A] font-bold text-sm">
                                {index + 1}
                              </div>
                              <p className="text-gray-300">
                                {step.trim()}
                              </p>
                            </motion.div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Botón iniciar cocina */}
                <div className="flex justify-end">
                  <motion.button
                    onClick={startCooking}
                    className="px-6 py-3 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-xl font-bold hover:shadow-[0_0_15px_rgba(244,114,182,0.5)] transition-all flex items-center gap-2"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <span>🔥</span>
                    ¡Vamos a cocinar!
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
