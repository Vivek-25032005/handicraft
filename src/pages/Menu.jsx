import React, { useState, useEffect } from 'react';
import { menuService, categoriesService } from '../services/api';

export default function MenuManagement() {
  const [menuItems, setMenuItems] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [loading, setLoading] = useState(true);

  // Add Item Modal state
  const [isAdding, setIsAdding] = useState(false);
  const [newItem, setNewItem] = useState({
    name: '',
    category: 'Pizza',
    price: '',
    image: '',
    status: 'Available',
    isVeg: true
  });

  // Edit Item Modal state
  const [editingItem, setEditingItem] = useState(null);

  // Add Category Modal state
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  // Manage Categories Console state
  const [isManagingCategories, setIsManagingCategories] = useState(false);
  const [renameCategoryState, setRenameCategoryState] = useState({ id: null, name: '' });

  // Fetch dynamic categories
  async function loadCategories() {
    try {
      const cats = await categoriesService.getCategories();
      setCategoriesList(cats);
      if (cats.length > 0 && !newItem.category) {
        setNewItem(prev => ({ ...prev, category: cats[0].name }));
      }
    } catch (err) {
      console.error("Failed to load categories", err);
      // Fallback in case of server failure
      const fallback = [
        { id: 1, name: 'Pizza' },
        { id: 2, name: 'Burger' },
        { id: 3, name: 'Pasta' },
        { id: 4, name: 'Drinks' },
        { id: 5, name: 'Desserts' },
        { id: 6, name: 'Snacks' }
      ];
      setCategoriesList(fallback);
    }
  }

  // Fetch dynamic menu list
  async function loadMenu() {
    try {
      const items = await menuService.getMenuItems();
      setMenuItems(items);
    } catch (err) {
      console.error("Failed to load menu", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMenu();
    loadCategories();
  }, []);

  // Delete Item Handler
  const handleDeleteItem = async (id) => {
    if (window.confirm('Are you sure you want to delete this item?')) {
      try {
        await menuService.deleteMenuItem(id);
        loadMenu();
      } catch (err) {
        console.error("Failed to delete menu item", err);
      }
    }
  };

  // Add Item Submit Handler
  const handleAddItemSubmit = async (e) => {
    e.preventDefault();
    if (!newItem.name.trim() || !newItem.price) {
      alert('Please fill out the name and price fields.');
      return;
    }

    try {
      await menuService.addMenuItem(newItem);
      setIsAdding(false);
      setNewItem({ name: '', category: categoriesList[0]?.name || 'Pizza', price: '', image: '', status: 'Available', isVeg: true });
      loadMenu();
    } catch (err) {
      console.error("Failed to add menu item", err);
      alert('Failed to add item. Please try again.');
    }
  };

  // Edit Item Submit Handler
  const handleEditItemSubmit = async (e) => {
    e.preventDefault();
    if (!editingItem.name.trim() || !editingItem.price) {
      alert('Please fill out all required fields.');
      return;
    }

    try {
      await menuService.updateMenuItem(editingItem.id, editingItem);
      setEditingItem(null);
      loadMenu();
      alert('✓ Menu item updated successfully!');
    } catch (err) {
      console.error("Failed to update menu item", err);
      alert('Failed to update item. Please try again.');
    }
  };

  // Add Category Submit Handler
  const handleAddCategorySubmit = async (e) => {
    e.preventDefault();
    if (!newCategoryName.trim()) {
      alert('Please enter a valid category name.');
      return;
    }

    const isDuplicate = categoriesList.some(c => c.name.toLowerCase() === newCategoryName.trim().toLowerCase());
    if (isDuplicate) {
      alert('Category already exists!');
      return;
    }

    try {
      await categoriesService.addCategory({ name: newCategoryName.trim() });
      setNewCategoryName('');
      setIsAddingCategory(false);
      await loadCategories();
      alert(`✓ Category "${newCategoryName.trim()}" added successfully!`);
    } catch (err) {
      console.error("Failed to add category", err);
      alert("Failed to add category. Check backend connection.");
    }
  };

  // Rename Category Submit Handler
  const handleRenameCategorySubmit = async (e) => {
    e.preventDefault();
    if (!renameCategoryState.name.trim()) return;

    try {
      await categoriesService.updateCategory(renameCategoryState.id, renameCategoryState.name.trim());
      setRenameCategoryState({ id: null, name: '' });
      await loadCategories();
      await loadMenu(); // reload to get new categories name mapping if any
      alert('✓ Category renamed successfully!');
    } catch (err) {
      console.error("Failed to rename category", err);
    }
  };

  // Delete Category Handler
  const handleDeleteCategory = async (id, name) => {
    if (window.confirm(`Are you sure you want to delete category "${name}"?\nItems in this category will not be deleted but won't be filtered under this category name.`)) {
      try {
        await categoriesService.deleteCategory(id);
        await loadCategories();
      } catch (err) {
        console.error("Failed to delete category", err);
      }
    }
  };

  // Filter Logic
  const filteredItems = menuItems.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All Categories' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="flex flex-col h-full bg-[#f4f7fe] space-y-6 p-4 sm:p-6 lg:p-8">

      {/* Top Header Row with Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none">
        <div>
          <h2 className="text-xl font-bold text-gray-800">Menu Management</h2>
          <p className="text-xs text-slate-400 font-semibold mt-1">Add, edit & organize categories or food dishes</p>
        </div>
        
        <div className="flex gap-2.5">
          <button 
            onClick={() => setIsManagingCategories(true)}
            className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-black px-4 py-2.5 rounded-xl shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            📋 Manage Categories
          </button>
          <button 
            onClick={() => setIsAddingCategory(true)}
            className="bg-[#f97316]/10 hover:bg-[#f97316]/20 text-[#f97316] border border-[#f97316]/20 text-xs font-black px-4 py-2.5 rounded-xl shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            📂 Add Category
          </button>
          <button 
            onClick={() => setIsAdding(true)}
            className="bg-[#1b62f3] hover:bg-blue-700 text-white text-xs font-black px-4 py-2.5 rounded-xl shadow-md shadow-blue-500/10 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span className="text-base font-normal leading-none">+</span> Add Dish
          </button>
        </div>
      </div>

      {/* === ADD DISH MODAL === */}
      {isAdding && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-6 animate-fade-in text-left">
            <h3 className="text-lg font-black text-gray-800">Add New Menu Item</h3>
            
            <form onSubmit={handleAddItemSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-extrabold text-gray-400 uppercase tracking-wider mb-1.5">Dish Name *</label>
                <input 
                  type="text" 
                  required
                  placeholder="E.g., Farm House Pizza"
                  value={newItem.name}
                  onChange={(e) => setNewItem({...newItem, name: e.target.value})}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 focus:border-[#1b62f3] rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1b62f3]/10"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-extrabold text-gray-400 uppercase tracking-wider mb-1.5">Category *</label>
                  <select 
                    value={newItem.category}
                    onChange={(e) => setNewItem({...newItem, category: e.target.value})}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none cursor-pointer"
                  >
                    {categoriesList.map(cat => (
                      <option key={cat.id} value={cat.name}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold text-gray-400 uppercase tracking-wider mb-1.5">Price (₹) *</label>
                  <input 
                    type="number" 
                    required
                    placeholder="E.g., 250"
                    value={newItem.price}
                    onChange={(e) => setNewItem({...newItem, price: e.target.value})}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 focus:border-[#1b62f3] rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1b62f3]/10"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-gray-400 uppercase tracking-wider mb-1.5">Image URL (Optional)</label>
                <input 
                  type="text" 
                  placeholder="https://images.unsplash.com/..."
                  value={newItem.image}
                  onChange={(e) => setNewItem({...newItem, image: e.target.value})}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 focus:border-[#1b62f3] rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1b62f3]/10"
                />
              </div>

              <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl border border-slate-100">
                <span className="text-xs font-bold text-slate-600">Veg / Non-Veg</span>
                <button
                  type="button"
                  onClick={() => setNewItem({ ...newItem, isVeg: !newItem.isVeg })}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-extrabold transition-all border ${
                    newItem.isVeg
                      ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                      : 'bg-rose-50 text-rose-600 border-rose-200'
                  }`}
                >
                  {newItem.isVeg ? '🟢 VEGETARIAN' : '🔴 NON-VEG'}
                </button>
              </div>

              <div className="flex items-center gap-3 pt-4 select-none">
                <button 
                  type="submit"
                  className="flex-1 py-3 bg-[#1b62f3] hover:bg-blue-700 text-white text-xs font-black rounded-xl shadow-md transition-colors cursor-pointer"
                >
                  Save Item
                </button>
                <button 
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="flex-1 py-3 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-black rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* === EDIT DISH MODAL === */}
      {editingItem && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-6 animate-fade-in text-left">
            <h3 className="text-lg font-black text-gray-800">Edit Menu Item</h3>
            
            <form onSubmit={handleEditItemSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-extrabold text-gray-400 uppercase tracking-wider mb-1.5">Dish Name *</label>
                <input 
                  type="text" 
                  required
                  placeholder="E.g., Farm House Pizza"
                  value={editingItem.name}
                  onChange={(e) => setEditingItem({...editingItem, name: e.target.value})}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 focus:border-[#1b62f3] rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1b62f3]/10"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-extrabold text-gray-400 uppercase tracking-wider mb-1.5">Category *</label>
                  <select 
                    value={editingItem.category}
                    onChange={(e) => setEditingItem({...editingItem, category: e.target.value})}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none cursor-pointer"
                  >
                    {categoriesList.map(cat => (
                      <option key={cat.id} value={cat.name}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-extrabold text-gray-400 uppercase tracking-wider mb-1.5">Price (₹) *</label>
                  <input 
                    type="number" 
                    required
                    placeholder="E.g., 250"
                    value={editingItem.price}
                    onChange={(e) => setEditingItem({...editingItem, price: e.target.value})}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 focus:border-[#1b62f3] rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1b62f3]/10"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-gray-400 uppercase tracking-wider mb-1.5">Image URL (Optional)</label>
                <input 
                  type="text" 
                  placeholder="https://images.unsplash.com/..."
                  value={editingItem.image}
                  onChange={(e) => setEditingItem({...editingItem, image: e.target.value})}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 focus:border-[#1b62f3] rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1b62f3]/10"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col bg-slate-50 p-3 rounded-xl border border-slate-100 text-left">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase mb-1">Status</span>
                  <select
                    value={editingItem.status}
                    onChange={(e) => setEditingItem({ ...editingItem, status: e.target.value })}
                    className="bg-transparent text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
                  >
                    <option value="Available">Available</option>
                    <option value="Unavailable">Unavailable</option>
                  </select>
                </div>

                <div className="flex flex-col bg-slate-50 p-3 rounded-xl border border-slate-100 text-left">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase mb-1">Diet Type</span>
                  <button
                    type="button"
                    onClick={() => setEditingItem({ ...editingItem, isVeg: !editingItem.isVeg })}
                    className={`text-center py-0.5 rounded text-[10px] font-extrabold transition-all border ${
                      editingItem.isVeg
                        ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                        : 'bg-rose-50 text-rose-600 border-rose-200'
                    }`}
                  >
                    {editingItem.isVeg ? '🟢 VEG' : '🔴 NON-VEG'}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4 select-none">
                <button 
                  type="submit"
                  className="flex-1 py-3 bg-[#1b62f3] hover:bg-blue-700 text-white text-xs font-black rounded-xl shadow-md transition-colors cursor-pointer"
                >
                  Save Changes
                </button>
                <button 
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="flex-1 py-3 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-black rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* === ADD CATEGORY MODAL === */}
      {isAddingCategory && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-6 animate-fade-in text-left">
            <h3 className="text-lg font-black text-gray-800">Add New Category</h3>
            
            <form onSubmit={handleAddCategorySubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-extrabold text-gray-400 uppercase tracking-wider mb-1.5">Category Name *</label>
                <input 
                  type="text" 
                  required
                  placeholder="E.g., Beverages"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 focus:border-[#f97316] rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/10"
                />
              </div>

              <div className="flex items-center gap-3 pt-4 select-none">
                <button 
                  type="submit"
                  className="flex-1 py-3 bg-[#f97316] hover:bg-orange-600 text-white text-xs font-black rounded-xl shadow-md transition-colors cursor-pointer"
                >
                  Create Category
                </button>
                <button 
                  type="button"
                  onClick={() => setIsAddingCategory(false)}
                  className="flex-1 py-3 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-black rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* === MANAGE CATEGORIES MODAL CONSOLE === */}
      {isManagingCategories && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-6 animate-fade-in text-left flex flex-col max-h-[90vh]">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-black text-gray-800">Manage Categories</h3>
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Dynamic rename or deletion</p>
              </div>
              <button 
                onClick={() => {
                  setIsManagingCategories(false);
                  setRenameCategoryState({ id: null, name: '' });
                }}
                className="w-8 h-8 rounded-full bg-slate-50 border border-slate-100 hover:bg-slate-100 text-slate-400 hover:text-slate-600 font-bold flex items-center justify-center cursor-pointer text-xs"
              >
                ✕
              </button>
            </div>

            {/* List of active categories */}
            <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 py-2">
              {categoriesList.map((cat) => (
                <div key={cat.id} className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex items-center justify-between gap-4">
                  {renameCategoryState.id === cat.id ? (
                    /* Rename Mode Form */
                    <form onSubmit={handleRenameCategorySubmit} className="flex gap-2 w-full">
                      <input 
                        type="text"
                        value={renameCategoryState.name}
                        onChange={(e) => setRenameCategoryState({...renameCategoryState, name: e.target.value})}
                        className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none"
                        required
                      />
                      <button type="submit" className="bg-[#22c55e] hover:bg-green-600 text-white text-[10px] font-black px-2.5 py-1 rounded-lg">Save</button>
                      <button type="button" onClick={() => setRenameCategoryState({ id: null, name: '' })} className="bg-white border border-slate-200 text-slate-600 text-[10px] font-black px-2.5 py-1 rounded-lg">Cancel</button>
                    </form>
                  ) : (
                    /* Display Mode */
                    <>
                      <span className="font-extrabold text-slate-700 text-sm tracking-wide">{cat.name}</span>
                      <div className="flex gap-1.5 select-none">
                        <button 
                          onClick={() => setRenameCategoryState({ id: cat.id, name: cat.name })}
                          className="bg-blue-50 hover:bg-blue-100 text-[#1b62f3] text-[10px] font-black px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          ✏️ Rename
                        </button>
                        <button 
                          onClick={() => handleDeleteCategory(cat.id, cat.name)}
                          className="bg-red-50 hover:bg-red-100 text-red-500 text-[10px] font-black px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          🗑️ Delete
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>

            <button 
              onClick={() => {
                setIsManagingCategories(false);
                setIsAddingCategory(true);
              }}
              className="w-full py-3 bg-[#f97316]/10 hover:bg-[#f97316]/20 text-[#f97316] border border-[#f97316]/20 text-xs font-black rounded-xl text-center cursor-pointer"
            >
              📂 Register New Category
            </button>
          </div>
        </div>
      )}

      {/* === FILTER & SEARCH CONTROLS === */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Search Input Box */}
        <div className="sm:col-span-2 relative">
          <input
            type="text"
            placeholder="Search menu items..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full !pl-12 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#1b62f3]/20 focus:border-[#1b62f3] shadow-sm"
          />
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2">
            <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.603 10.601Z" />
          </svg>
        </div>

        {/* Category Selector Dropdown */}
        <div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm text-gray-700 font-medium focus:outline-none focus:ring-2 focus:ring-[#1b62f3]/20 focus:border-[#1b62f3] shadow-sm cursor-pointer"
          >
            <option value="All Categories">All Categories</option>
            {categoriesList.map((cat) => (
              <option key={cat.id} value={cat.name}>{cat.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* === CARD GRID CONTAINER === */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center text-gray-400">
          Loading menu items...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center text-gray-400 font-medium">
          No matching food items found
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
          {filteredItems.map((item) => (
            <div key={item.id} className="bg-white rounded-3xl border border-gray-100/70 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden flex flex-col group relative">
              
              {/* Image Frame */}
              <div className="h-40 w-full overflow-hidden bg-gray-50 relative select-none">
                {item.image ? (
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-5xl bg-slate-100">🍕</div>
                )}
                
                {/* Category absolute badge */}
                <span className="absolute top-3 left-3 px-3 py-1 rounded-xl text-[10px] font-extrabold uppercase tracking-wider bg-white/95 text-gray-800 shadow-sm backdrop-blur-sm">
                  {item.category}
                </span>

                {/* Edit Button Absolute */}
                <button
                  onClick={() => setEditingItem(item)}
                  className="absolute top-3 right-12 bg-white/90 hover:bg-[#1b62f3] text-slate-500 hover:text-white p-2 rounded-xl transition-all duration-200 shadow-sm backdrop-blur-sm cursor-pointer"
                  title="Edit Item"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                  </svg>
                </button>
                
                {/* Delete button absolute */}
                <button
                  onClick={() => handleDeleteItem(item.id)}
                  className="absolute top-3 right-3 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white p-2 rounded-xl transition-all duration-200 shadow-sm backdrop-blur-sm cursor-pointer"
                  title="Delete Item"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                  </svg>
                </button>
              </div>

              {/* Card Body */}
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div className="space-y-1.5 text-left">
                  <div className="flex items-center gap-1.5">
                    {/* Veg indicator square */}
                    <span className={`w-3.5 h-3.5 rounded border flex items-center justify-center text-[7px] font-black leading-none ${
                      item.isVeg ? 'border-emerald-500 text-emerald-500 bg-emerald-50' : 'border-rose-500 text-rose-500 bg-rose-50'
                    }`}>
                      ●
                    </span>
                    <h4 className="font-extrabold text-gray-800 text-sm leading-tight truncate group-hover:text-[#1b62f3] transition-colors">{item.name}</h4>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-base font-black text-gray-900">₹{item.price}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-block border ${item.status === 'Available'
                        ? 'bg-[#f1fbf6] text-[#22c55e] border-[#bbf7d0]'
                        : 'bg-[#fef2f2] text-[#ef4444] border-[#fecaca]'
                      }`}>
                      {item.status}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  );
}