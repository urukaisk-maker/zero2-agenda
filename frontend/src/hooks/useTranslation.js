import { useState, useCallback } from 'react';

export function useTranslation() {
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatedText, setTranslatedText] = useState('');
  const [error, setError] = useState(null);

  const translateText = useCallback(async (text, targetLang = 'en', sourceLang = 'es') => {
    if (!text) return '';
    
    setIsTranslating(true);
    setError(null);
    
    try {
      const libreTranslateUrl = import.meta.env.VITE_LIBRETRANSLATE_URL || 'https://libretranslate.com';
      
      const response = await fetch(`${libreTranslateUrl}/translate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          q: text,
          source: sourceLang,
          target: targetLang,
          format: 'text'
        })
      });
      
      if (!response.ok) {
        throw new Error('Error en la traducción');
      }
      
      const data = await response.json();
      setTranslatedText(data.translatedText);
      return data.translatedText;
    } catch (err) {
      setError(err.message);
      console.error('Error traduciendo:', err);
      return text;
    } finally {
      setIsTranslating(false);
    }
  }, []);

  const translateCurrentRecipe = useCallback(async () => {
    const recipeElement = document.querySelector('.recipe-content');
    if (recipeElement) {
      const text = recipeElement.textContent;
      const translated = await translateText(text, 'en', 'es');
      
      // Mostrar notificación
      if (translated && translated !== text) {
        // Crear notificación temporal
        const notification = document.createElement('div');
        notification.className = 'fixed top-20 right-4 z-50 bg-gradient-to-r from-[#00ff9d] to-[#8a2be2] text-white px-4 py-2 rounded-lg shadow-[0_0_15px_rgba(0,255,157,0.5)]';
        notification.innerHTML = `
          <div class="flex items-center gap-2">
            <span>🌐</span>
            <div>
              <div class="font-bold">Traducción completada</div>
              <div class="text-sm">${translated.substring(0, 100)}...</div>
            </div>
          </div>
        `;
        document.body.appendChild(notification);
        
        setTimeout(() => {
          if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
          }
        }, 5000);
      }
    }
  }, [translateText]);

  return {
    isTranslating,
    translatedText,
    error,
    translateText,
    translateCurrentRecipe
  };
}
