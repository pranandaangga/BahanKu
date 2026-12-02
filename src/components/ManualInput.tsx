import React, { useMemo, useState } from 'react';
import { X, Search, ArrowLeft, Camera } from 'lucide-react';
import { BAHANKU_CLASS_GROUPS, normalizeIngredient } from '../services/ingredientAliases';

interface ManualInputProps {
  onSearchRecipes: (ingredients: string[]) => void;
  onBack: () => void;
  onCameraSwitch: () => void;
}

export const ManualInput: React.FC<ManualInputProps> = ({
  onSearchRecipes,
  onBack,
  onCameraSwitch,
}) => {
  const [ingredients, setIngredients] = useState<string[]>([
    'bawang putih',
    'cabai',
    'tahu',
    'telur',
  ]);
  const [inputValue, setInputValue] = useState<string>('');
  const [activeGroup, setActiveGroup] = useState<string>(BAHANKU_CLASS_GROUPS[0].category);
  const [classFilter, setClassFilter] = useState<string>('');

  const addIngredient = (name: string) => {
    const norm = normalizeIngredient(name);
    if (!norm) return;
    if (ingredients.includes(norm)) return;
    setIngredients([...ingredients, norm]);
    setInputValue('');
  };

  const removeIngredient = (name: string) => {
    setIngredients(ingredients.filter((item) => item !== name));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addIngredient(inputValue);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let finalList = ingredients;
    if (inputValue.trim()) {
      const norm = normalizeIngredient(inputValue);
      if (norm && !ingredients.includes(norm)) {
        finalList = [...ingredients, norm];
        setIngredients(finalList);
      }
      setInputValue('');
    }
    if (finalList.length > 0) {
      onSearchRecipes(finalList);
    }
  };

  const visibleItems = useMemo(() => {
    const q = classFilter.trim().toLowerCase();
    if (q) {
      const all = BAHANKU_CLASS_GROUPS.flatMap((g) => g.items);
      return all.filter((item) => {
        const display = item.replace(/_/g, ' ');
        const indo = normalizeIngredient(item);
        return display.includes(q) || indo.includes(q);
      });
    }
    return BAHANKU_CLASS_GROUPS.find((g) => g.category === activeGroup)?.items || [];
  }, [activeGroup, classFilter]);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Top back button */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 hover:text-stone-900 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Beranda</span>
        </button>

        <button
          onClick={onCameraSwitch}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 hover:text-orange-800 bg-orange-50 hover:bg-orange-100 px-3 py-1.5 rounded-lg border border-orange-200 transition"
        >
          <Camera className="w-3.5 h-3.5" />
          <span>Gunakan Foto Kamera</span>
        </button>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-sm">
        <div className="text-center max-w-xl mx-auto mb-6">
          <h2 className="text-2xl font-bold text-stone-900 tracking-tight">
            Masukkan Bahan Makanan
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Ketik bahan yang kamu punya atau pilih dari 74 kelas bahan model <span className="font-semibold">bahanku01.pt</span>.
          </p>
        </div>

        {/* Form Input with Chips */}
        <form onSubmit={handleSubmit} className="mb-6">
          <div className="p-3 sm:p-4 rounded-2xl border-2 border-stone-300 focus-within:border-orange-500 bg-stone-50/50 transition">
            <span className="text-xs font-bold text-stone-500 block mb-2">
              Bahan Saya ({ingredients.length}):
            </span>

            {/* Chips Container */}
            <div className="flex flex-wrap gap-2 mb-3">
              {ingredients.map((ing) => (
                <span
                  key={ing}
                  className="inline-flex items-center gap-1.5 bg-orange-100/90 text-orange-950 font-semibold text-sm px-3 py-1.5 rounded-full border border-orange-200 shadow-xs"
                >
                  <span className="capitalize">{ing.replace(/_/g, ' ')}</span>
                  <button
                    type="button"
                    onClick={() => removeIngredient(ing)}
                    className="w-4 h-4 rounded-full hover:bg-orange-200/80 flex items-center justify-center transition"
                    title={`Hapus ${ing}`}
                    aria-label={`Hapus bahan ${ing}`}
                  >
                    <X className="w-3 h-3 text-orange-800" />
                  </button>
                </span>
              ))}
            </div>

            {/* Text Input inside box */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ketik bahan lalu tekan Enter atau koma (misal: ayam, udang, tomat, cabai)..."
                className="flex-1 bg-transparent text-stone-900 placeholder:text-stone-400 text-sm focus:outline-none py-1"
              />
              <button
                type="button"
                onClick={() => addIngredient(inputValue)}
                disabled={!inputValue.trim()}
                className="px-3.5 py-1.5 bg-stone-200 hover:bg-stone-300 disabled:opacity-40 text-stone-800 font-semibold text-xs rounded-lg transition"
              >
                + Tambah
              </button>
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={ingredients.length === 0 && !inputValue.trim()}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-bold text-base transition shadow-md ${
                ingredients.length === 0 && !inputValue.trim()
                  ? 'bg-stone-300 text-stone-500 cursor-not-allowed'
                  : 'bg-orange-600 hover:bg-orange-700 active:bg-orange-800 text-white'
              }`}
            >
              <Search className="w-5 h-5" />
              <span>Cari Resep ({ingredients.length} Bahan)</span>
            </button>
          </div>
        </form>

        {/* Quick Suggestion Categories (all 74 bahanku01.pt classes) */}
        <div className="pt-6 border-t border-stone-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-bold text-stone-600 uppercase tracking-wider">
              74 Kelas Bahan bahanku01.pt:
            </span>
            <input
              type="text"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              placeholder="Filter kelas bahan..."
              className="px-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 sm:w-52"
            />
          </div>

          {!classFilter.trim() && (
            <div className="flex flex-wrap gap-1.5">
              {BAHANKU_CLASS_GROUPS.map((group) => {
                const isActive = group.category === activeGroup;
                return (
                  <button
                    key={group.category}
                    type="button"
                    onClick={() => setActiveGroup(group.category)}
                    className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition ${
                      isActive
                        ? 'bg-stone-900 text-white'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                    }`}
                  >
                    {group.category} ({group.items.length})
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {visibleItems.map((item) => {
              const norm = normalizeIngredient(item);
              const isSelected = ingredients.includes(norm);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => (isSelected ? removeIngredient(norm) : addIngredient(item))}
                  title={`${item.replace(/_/g, ' ')} (${norm})`}
                  className={`text-xs px-2.5 py-1 rounded-lg border transition ${
                    isSelected
                      ? 'bg-orange-600 border-orange-600 text-white font-medium shadow-xs'
                      : 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-stone-700'
                  }`}
                >
                  {isSelected ? '✓ ' : '+ '}
                  <span className="capitalize">{norm}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
