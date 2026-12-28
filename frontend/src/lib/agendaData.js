// Datos y constantes de la página de Agenda, extraídos del componente
// (Tarea 5.1) para poder testearlos sin montar la página completa.

// Colores para washi tape según categoría
export const WASHI_COLORS = {
  trabajo: 'bg-mint-300',
  estudio: 'bg-mint-400',
  ocio: 'bg-lilac-300',
  personal: 'bg-lilac-400',
  salud: 'bg-mint-300',
  finanzas: 'bg-rosa-300',
  familia: 'bg-rosa-400',
  otros: 'bg-lilac-300',
};

// Colores para post-it según categoría
export const STICKY_COLORS = {
  trabajo: 'bg-mint-100/20 border-mint-300',
  estudio: 'bg-mint-100/30 border-mint-400',
  ocio: 'bg-lilac-100/20 border-lilac-300',
  personal: 'bg-lilac-100/30 border-lilac-400',
  salud: 'bg-mint-100/30 border-mint-400',
  finanzas: 'bg-rosa-100/20 border-rosa-300',
  familia: 'bg-rosa-100/30 border-rosa-400',
  otros: 'bg-lilac-100/20 border-lilac-300',
};

// Datos de ejemplo
export const SAMPLE_EVENTS = [
  { title: 'Clase de dibujo', start_time: '17:00', end_time: '18:30', date: new Date().toISOString().split('T')[0], category: 'ocio', completed: false },
  { title: 'Preparar cena', start_time: '19:30', end_time: '20:30', date: new Date().toISOString().split('T')[0], category: 'personal', completed: false },
  { title: 'Ver nuevo capítulo', start_time: '21:00', end_time: '22:00', date: new Date().toISOString().split('T')[0], category: 'ocio', completed: false },
];
