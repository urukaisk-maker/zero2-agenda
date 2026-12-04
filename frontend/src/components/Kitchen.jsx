import React, { useState, useEffect } from 'react';

export default function Kitchen({ token }) {
  const [recipes, setRecipes] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [mealPlan, setMealPlan] = useState({});
  const [formData, setFormData] = useState({
    name: '', ingredients: '', instructions: '', prepTime: 0,
    difficulty: 'fácil', category: 'cena'
  });

  useEffect(() => {
    fetchRecipes();
  }, []);

  async function fetchRecipes() {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/recipes`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setRecipes(data);
    } catch (error) {
      console.error('Error:', error);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/recipes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          ...formData,
          ingredients: formData.ingredients.split('\n').filter(i => i.trim()),
          instructions: formData.instructions.split('\n').filter(i => i.trim())
        })
      });
      setShowForm(false);
      setFormData({ name: '', ingredients: '', instructions: '', prepTime: 0, difficulty: 'fácil', category: 'cena' });
      fetchRecipes();
    } catch (error) {
      console.error('Error:', error);
    }
  }

  function assignRecipe(day, meal) {
    setMealPlan({
      ...mealPlan,
      [`${day}-${meal}`]: recipes.length > 0 ? recipes[Math.floor(Math.random() * recipes.length)].id : null
    });
  }

  const days = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  const meals = ['desayuno', 'almuerzo', 'cena'];
  const categories = ['desayuno', 'almuerzo', 'cena', 'postre', 'snack'];

  return (
    <div className="kitchen-container">
      <div className="kitchen-header">
        <h2>🍳 Cocina Zero Two</h2>
        <button onClick={() => setShowForm(true)} className="btn-add">+</button>
      </div>
      <div className="kitchen-section">
        <h3>📋 Planificador de Comidas</h3>
        <div className="meal-plan">
          <div className="meal-plan-header">
            <div>Día</div>
            {meals.map(meal => <div key={meal} className="meal-type">{meal}</div>)}
          </div>
          {days.map(day => (
            <div key={day} className="meal-plan-row">
              <div className="meal-day">{day}</div>
              {meals.map(meal => (
                <div key={meal} className="meal-cell">
                  {mealPlan[`${day}-${meal}`] ? (
                    <span className="assigned-recipe">
                      {recipes.find(r => r.id === mealPlan[`${day}-${meal}`])?.name || 'Receta'}
                    </span>
                  ) : (
                    <button
                      onClick={() => assignRecipe(day, meal)}
                      className="btn-assign"
                    >
                      Asignar
                    </button>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="kitchen-section">
        <h3>📖 Mis Recetas</h3>
        <div className="recipes-grid">
          {recipes.length === 0 ? (
            <p className="no-recipes">¡Crea tu primera receta! 🍝</p>
          ) : (
            recipes.map(recipe => (
              <div key={recipe.id} className="recipe-card">
                <div className="recipe-header">
                  <h4>{recipe.name}</h4>
                  <span className="recipe-category">{recipe.category}</span>
                </div>
                <div className="recipe-meta">
                  <span>⏱️ {recipe.prepTime} min</span>
                  <span>⭐ {recipe.difficulty}</span>
                </div>
                <div className="recipe-ingredients">
                  <strong>Ingredientes:</strong>
                  <ul>
                    {recipe.ingredients?.slice(0, 5).map((ing, i) => <li key={i}>{ing}</li>)}
                    {recipe.ingredients?.length > 5 && <li>+{recipe.ingredients.length - 5} más</li>}
                  </ul>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Nueva Receta</h3>
            <form onSubmit={handleSubmit} className="recipe-form">
              <input
                type="text"
                placeholder="Nombre de la receta"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
              <textarea
                placeholder="Ingredientes (uno por línea)"
                value={formData.ingredients}
                onChange={(e) => setFormData({ ...formData, ingredients: e.target.value })}
                rows="4"
                required
              />
              <textarea
                placeholder="Instrucciones (uno por línea)"
                value={formData.instructions}
                onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                rows="4"
                required
              />
              <div className="form-row">
                <input
                  type="number"
                  placeholder="Tiempo (min)"
                  value={formData.prepTime}
                  onChange={(e) => setFormData({ ...formData, prepTime: parseInt(e.target.value) || 0 })}
                />
                <select
                  value={formData.difficulty}
                  onChange={(e) => setFormData({ ...formData, difficulty: e.target.value })}
                >
                  <option value="fácil">Fácil</option>
                  <option value="medio">Medio</option>
                  <option value="difícil">Difícil</option>
                </select>
              </div>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              >
                {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
              </select>
              <div className="modal-actions">
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Cancelar</button>
                <button type="submit" className="btn-primary">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
