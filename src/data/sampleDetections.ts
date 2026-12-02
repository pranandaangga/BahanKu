import type { DemoScenario } from '../types';

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'scenario-a',
    label: 'Skenario A',
    title: 'Chicken + Ginger + Green Onion + Garlic',
    image: 'https://images.unsplash.com/photo-1587593810167-a84920ea0781?auto=format&fit=crop&w=600&q=80',
    tags: ['Chicken', 'Ginger', 'Green Onion', 'Garlic'],
    ingredients: [
      { name: 'ayam', confidence: 0.96 },
      { name: 'jahe', confidence: 0.92 },
      { name: 'daun bawang', confidence: 0.90 },
      { name: 'bawang putih', confidence: 0.94 },
    ],
  },
  {
    id: 'scenario-b',
    label: 'Skenario B',
    title: 'Shrimp + Chili + Garlic + Shallot',
    image: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=600&q=80',
    tags: ['Shrimp', 'Chili', 'Garlic', 'Shallot'],
    ingredients: [
      { name: 'udang', confidence: 0.95 },
      { name: 'cabai', confidence: 0.90 },
      { name: 'bawang putih', confidence: 0.93 },
      { name: 'bawang merah', confidence: 0.91 },
    ],
  },
  {
    id: 'scenario-c',
    label: 'Skenario C',
    title: 'Tofu + Broccoli + Mushroom + Carrot',
    image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80',
    tags: ['Tofu', 'Broccoli', 'Mushroom', 'Carrot'],
    ingredients: [
      { name: 'tahu', confidence: 0.94 },
      { name: 'brokoli', confidence: 0.91 },
      { name: 'jamur', confidence: 0.89 },
      { name: 'wortel', confidence: 0.93 },
    ],
  },
  {
    id: 'scenario-d',
    label: 'Skenario D',
    title: 'Egg + Tomato + Potato + Cabbage',
    image: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=600&q=80',
    tags: ['Egg', 'Tomato', 'Potato', 'Cabbage'],
    ingredients: [
      { name: 'telur', confidence: 0.95 },
      { name: 'tomat', confidence: 0.90 },
      { name: 'kentang', confidence: 0.92 },
      { name: 'kol', confidence: 0.88 },
    ],
  },
  {
    id: 'scenario-e',
    label: 'Skenario E',
    title: 'Tempeh + Green Bean + Chili + Garlic',
    image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=600&q=80',
    tags: ['Tempeh', 'Green Bean', 'Chili', 'Garlic'],
    ingredients: [
      { name: 'tempe', confidence: 0.93 },
      { name: 'kacang panjang', confidence: 0.89 },
      { name: 'cabai', confidence: 0.90 },
      { name: 'bawang putih', confidence: 0.94 },
    ],
  },
];
