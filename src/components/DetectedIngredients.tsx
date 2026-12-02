import React, { useState } from 'react';
import { Check, Trash2, Plus, Edit2, AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import type { DetectedIngredient } from '../types';
import { normalizeIngredient } from '../services/ingredientAliases';

interface DetectedIngredientsProps {
  ingredients: DetectedIngredient[];
  previewImage?: string | null;
  modelName?: string;
  onUpdateIngredients: (updated: DetectedIngredient[]) => void;
  onConfirm: () => void;
  onRetake: () => void;
}

export const DetectedIngredients: React.FC<DetectedIngredientsProps> = ({
  ingredients,
  previewImage,
  modelName = 'bahanku01.pt',
  onUpdateIngredients,
  onConfirm,
  onRetake,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState<string>('');
  const [newIngredientInput, setNewIngredientInput] = useState<string>('');
  const [showAddForm, setShowAddForm] = useState<boolean>(false);

  // Hapus satu bahan
  const handleDelete = (id: string) => {
    const next = ingredients.filter((item) => item.id !== id);
    onUpdateIngredients(next);
  };

  // Mulai edit
  const startEdit = (item: DetectedIngredient) => {
    setEditingId(item.id);
    setEditingText(item.name);
  };

  // Simpan edit
  const saveEdit = (id: string) => {
    if (!editingText.trim()) return;
    const normalized = normalizeIngredient(editingText.trim());
    const next = ingredients.map((item) =>
      item.id === id
        ? { ...item, name: normalized, isManual: true }
        : item
    );
    onUpdateIngredients(next);
    setEditingId(null);
    setEditingText('');
  };

  // Tambah bahan baru
  const handleAddIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIngredientInput.trim()) return;
    const normalized = normalizeIngredient(newIngredientInput.trim());
    
    // Cegah duplikasi
    if (ingredients.some((ing) => ing.name.toLowerCase() === normalized.toLowerCase())) {
      alert(`Bahan "${normalized}" sudah ada di dalam daftar.`);
      return;
    }

    const newItem: DetectedIngredient = {
      id: `manual-${Date.now()}`,
      name: normalized,
      confidence: 1.0, // Manual input = 100% confidence
      isManual: true,
    };

    onUpdateIngredients([...ingredients, newItem]);
    setNewIngredientInput('');
    setShowAddForm(false);
  };

  // Saran cepat tambahan bahan
  const quickSuggestions = ['bawang merah', 'bawang putih', 'tomat', 'cabai', 'telur', 'ayam', 'tahu', 'tempe', 'jahe', 'daun bawang'];

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Back button */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onRetake}
          className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 hover:text-stone-900 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Foto Ulang / Ganti Gambar</span>
        </button>

        <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
          AI Detection Complete
        </span>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-sm">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-stone-100">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h2 className="text-2xl font-bold text-stone-900 tracking-tight">
                AI menemukan bahan berikut:
              </h2>
            </div>
            <p className="text-sm text-stone-600">
              Periksa hasil deteksi di bawah ini. Kamu dapat mengoreksi atau menambah bahan.
            </p>
          </div>

          <div className="px-4 py-2 bg-orange-50 border border-orange-200 rounded-xl text-center flex-shrink-0">
            <span className="text-xs text-orange-800 font-medium block">Total Ditemukan</span>
            <span className="text-xl font-extrabold text-orange-600">
              {ingredients.length} Bahan
            </span>
          </div>
        </div>

        {/* Thumbnail & Bounding Box Visualizer Banner */}
        {previewImage && (
          <div className="my-5 rounded-2xl border border-stone-200 overflow-hidden bg-stone-900 shadow-sm">
            <div className="px-4 py-2.5 bg-stone-800 text-white flex items-center justify-between text-xs">
              <span className="font-semibold flex items-center gap-2 text-orange-300">
                <span>🎯</span> Visualisasi Deteksi YOLOv8 (Bounding Box)
              </span>
              <span className="text-stone-400 text-[11px]">
                Model: <strong>{modelName}</strong>
              </span>
            </div>
            <div className="relative max-h-72 flex items-center justify-center bg-stone-950">
              <img
                src={previewImage}
                alt="Visualisasi Deteksi AI"
                className="max-h-72 w-full object-contain"
              />
            </div>
          </div>
        )}

        {/* Correction Notice Banner */}
        <div className="my-4 p-3.5 bg-stone-50 rounded-2xl border border-stone-200 flex items-center gap-3">
          <div className="text-xs text-stone-600 leading-relaxed">
            <span className="font-semibold text-stone-800 block mb-0.5">
              💡 Koreksi jika ada yang kurang tepat
            </span>
            Hasil deteksi AI dapat disesuaikan. Klik ikon pensil untuk mengubah nama, atau hapus bahan jika salah terdeteksi sebelum mencari resep.
          </div>
        </div>

        {/* Ingredients Cards List */}
        <div className="space-y-3 my-6">
          {ingredients.length === 0 ? (
            <div className="text-center py-8 border-2 border-dashed border-stone-200 rounded-2xl">
              <AlertCircle className="w-8 h-8 text-stone-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-stone-700">Belum ada bahan di daftar.</p>
              <p className="text-xs text-stone-500 mt-1">Tambahkan bahan menggunakan tombol di bawah ini.</p>
            </div>
          ) : (
            ingredients.map((item) => {
              const isEditing = editingId === item.id;
              const confidencePercent = Math.round(item.confidence * 100);

              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-3.5 sm:p-4 rounded-xl border border-stone-200 hover:border-orange-200 bg-stone-50/70 transition"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0 mr-2">
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
                      <Check className="w-4 h-4 stroke-[3]" />
                    </div>

                    {isEditing ? (
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          type="text"
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveEdit(item.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          className="flex-1 px-3 py-1.5 text-sm border border-orange-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => saveEdit(item.id)}
                          className="px-3 py-1.5 text-xs font-semibold bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2.5 py-1.5 text-xs text-stone-600 hover:bg-stone-200 rounded-lg transition"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-bold text-stone-900 text-base capitalize">
                          {item.name.replace(/_/g, ' ')}
                        </span>

                        {/* Confidence score badge */}
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                            item.isManual
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}
                          title={item.isManual ? 'Ditambahkan manual' : `Tingkat keyakinan AI: ${confidencePercent}%`}
                        >
                          {item.isManual ? 'Manual' : `✓ ${confidencePercent}%`}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Actions: Edit & Delete */}
                  {!isEditing && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="p-2 text-stone-500 hover:text-stone-800 hover:bg-stone-200/60 rounded-lg transition"
                        title="Edit nama bahan"
                        aria-label={`Edit bahan ${item.name}`}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="p-2 text-stone-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                        title="Hapus bahan ini"
                        aria-label={`Hapus bahan ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Add Ingredient Section */}
        {showAddForm ? (
          <form onSubmit={handleAddIngredient} className="p-4 bg-orange-50/50 rounded-2xl border border-orange-200 mb-6">
            <span className="text-xs font-bold text-orange-900 uppercase tracking-wider block mb-2">
              Tambah Bahan Manual
            </span>
            <div className="flex gap-2">
              <input
                type="text"
                value={newIngredientInput}
                onChange={(e) => setNewIngredientInput(e.target.value)}
                placeholder="Ketik nama bahan (contoh: tomat, kecap, santan)..."
                className="flex-1 px-4 py-2.5 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                autoFocus
              />
              <button
                type="submit"
                className="px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm rounded-xl transition shadow-sm"
              >
                Tambahkan
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setNewIngredientInput('');
                }}
                className="px-3 py-2.5 text-stone-600 hover:bg-stone-200 text-sm font-medium rounded-xl transition"
              >
                Batal
              </button>
            </div>

            {/* Quick Suggestions Chips */}
            <div className="mt-3 flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-stone-500 mr-1">Saran cepat:</span>
              {quickSuggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setNewIngredientInput(suggestion)}
                  className="text-xs bg-white hover:bg-orange-100 text-stone-700 px-2 py-0.5 rounded-md border border-stone-200 transition"
                >
                  + {suggestion}
                </button>
              ))}
            </div>
          </form>
        ) : (
          <div className="mb-8">
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="inline-flex items-center gap-2 text-sm font-semibold text-orange-700 hover:text-orange-800 bg-orange-50 hover:bg-orange-100/70 border border-orange-200 px-4 py-2.5 rounded-xl transition"
            >
              <Plus className="w-4 h-4" />
              <span>+ Tambahkan Bahan</span>
            </button>
          </div>
        )}

        {/* Action Confirm Buttons */}
        <div className="pt-4 border-t border-stone-200 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onConfirm}
            disabled={ingredients.length === 0}
            className={`flex-1 inline-flex items-center justify-center gap-2 px-6 py-4 rounded-2xl font-bold text-base transition shadow-md ${
              ingredients.length === 0
                ? 'bg-stone-300 text-stone-500 cursor-not-allowed'
                : 'bg-orange-600 hover:bg-orange-700 active:bg-orange-800 text-white shadow-orange-600/20'
            }`}
          >
            <Check className="w-5 h-5 stroke-[3]" />
            <span>✓ Gunakan Bahan Ini (Temukan Resep)</span>
          </button>

          <button
            type="button"
            onClick={onRetake}
            className="px-5 py-3.5 border border-stone-300 hover:bg-stone-100 text-stone-700 font-semibold rounded-2xl transition text-sm flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Foto Ulang</span>
          </button>
        </div>
      </div>
    </div>
  );
};
