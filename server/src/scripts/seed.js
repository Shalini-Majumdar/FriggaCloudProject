import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { loadEnv } from '../config/env.js';
import { Product } from '../models/Product.js';

const PRODUCTS = [
  // produce
  { name: 'Bananas (1kg)', description: 'Fresh ripe bananas', category: 'produce', pricePaise: 4000, stock: 120 },
  { name: 'Red Apples (1kg)', description: 'Crisp red apples', category: 'produce', pricePaise: 18000, stock: 80 },
  { name: 'Tomatoes (1kg)', description: 'Vine-ripened tomatoes', category: 'produce', pricePaise: 6000, stock: 90 },
  { name: 'Onions (1kg)', description: 'Yellow cooking onions', category: 'produce', pricePaise: 4500, stock: 100 },
  { name: 'Potatoes (1kg)', description: 'All-purpose potatoes', category: 'produce', pricePaise: 5000, stock: 110 },
  { name: 'Spinach (250g)', description: 'Washed baby spinach', category: 'produce', pricePaise: 3500, stock: 40 },

  // dairy
  { name: 'Whole Milk (1L)', description: 'Pasteurized whole milk', category: 'dairy', pricePaise: 6500, stock: 60 },
  { name: 'Greek Yogurt (500g)', description: 'Plain Greek yogurt', category: 'dairy', pricePaise: 12000, stock: 45 },
  { name: 'Cheddar Cheese (200g)', description: 'Aged cheddar block', category: 'dairy', pricePaise: 22000, stock: 30 },
  { name: 'Butter (200g)', description: 'Salted butter', category: 'dairy', pricePaise: 9500, stock: 50 },
  { name: 'Paneer (200g)', description: 'Fresh cottage cheese', category: 'dairy', pricePaise: 8500, stock: 1 },

  // bakery
  { name: 'White Bread Loaf', description: 'Sliced white bread', category: 'bakery', pricePaise: 5000, stock: 35 },
  { name: 'Whole Wheat Bread Loaf', description: 'Sliced whole wheat bread', category: 'bakery', pricePaise: 5500, stock: 35 },
  { name: 'Croissants (4-pack)', description: 'Buttery croissants', category: 'bakery', pricePaise: 16000, stock: 20 },
  { name: 'Bagels (6-pack)', description: 'Plain bagels', category: 'bakery', pricePaise: 14000, stock: 1 },

  // pantry
  { name: 'Basmati Rice (5kg)', description: 'Long-grain basmati rice', category: 'pantry', pricePaise: 75000, stock: 40 },
  { name: 'Whole Wheat Flour (5kg)', description: 'Atta for rotis', category: 'pantry', pricePaise: 35000, stock: 40 },
  { name: 'Sugar (1kg)', description: 'Refined white sugar', category: 'pantry', pricePaise: 5500, stock: 70 },
  { name: 'Salt (1kg)', description: 'Iodized table salt', category: 'pantry', pricePaise: 2500, stock: 90 },
  { name: 'Cooking Oil (1L)', description: 'Refined sunflower oil', category: 'pantry', pricePaise: 18000, stock: 55 },
  { name: 'Toor Dal (1kg)', description: 'Split pigeon peas', category: 'pantry', pricePaise: 16000, stock: 45 },
  { name: 'Pasta (500g)', description: 'Durum wheat penne', category: 'pantry', pricePaise: 8000, stock: 1 },

  // beverages
  { name: 'Orange Juice (1L)', description: '100% orange juice', category: 'beverages', pricePaise: 12000, stock: 40 },
  { name: 'Cola (2L)', description: 'Carbonated cola drink', category: 'beverages', pricePaise: 9000, stock: 60 },
  { name: 'Green Tea (25 bags)', description: 'Loose-leaf green tea bags', category: 'beverages', pricePaise: 15000, stock: 30 },
  { name: 'Instant Coffee (100g)', description: 'Freeze-dried coffee', category: 'beverages', pricePaise: 24000, stock: 25 },
  { name: 'Mineral Water (1L)', description: 'Packaged drinking water', category: 'beverages', pricePaise: 2000, stock: 150 },

  // snacks
  { name: 'Potato Chips (150g)', description: 'Salted potato chips', category: 'snacks', pricePaise: 6000, stock: 70 },
  { name: 'Mixed Nuts (200g)', description: 'Roasted mixed nuts', category: 'snacks', pricePaise: 28000, stock: 25 },
  { name: 'Chocolate Bar (100g)', description: 'Milk chocolate bar', category: 'snacks', pricePaise: 9000, stock: 1 },
  { name: 'Biscuits (300g)', description: 'Glucose biscuits', category: 'snacks', pricePaise: 4500, stock: 55 },
  { name: 'Popcorn (100g)', description: 'Microwave popcorn', category: 'snacks', pricePaise: 7000, stock: 35 },

  // household
  { name: 'Dish Soap (500ml)', description: 'Grease-cutting dish soap', category: 'household', pricePaise: 8500, stock: 40 },
  { name: 'Laundry Detergent (1kg)', description: 'Powder detergent', category: 'household', pricePaise: 25000, stock: 30 },
  { name: 'Paper Towels (2 rolls)', description: 'Absorbent paper towels', category: 'household', pricePaise: 12000, stock: 45 },
  { name: 'Trash Bags (30-pack)', description: 'Heavy-duty trash bags', category: 'household', pricePaise: 15000, stock: 1 },
  { name: 'Sponges (6-pack)', description: 'Kitchen cleaning sponges', category: 'household', pricePaise: 6000, stock: 50 },

  // personal care
  { name: 'Toothpaste (100g)', description: 'Fluoride toothpaste', category: 'personal_care', pricePaise: 9000, stock: 40 },
  { name: 'Shampoo (200ml)', description: 'Daily-use shampoo', category: 'personal_care', pricePaise: 16000, stock: 35 },
  { name: 'Hand Soap (250ml)', description: 'Moisturizing hand soap', category: 'personal_care', pricePaise: 7500, stock: 45 },
  { name: 'Deodorant Spray', description: 'Long-lasting deodorant', category: 'personal_care', pricePaise: 11000, stock: 1 },
  { name: 'Shaving Cream (100g)', description: 'Smooth shaving cream', category: 'personal_care', pricePaise: 9500, stock: 30 },

  // frozen
  { name: 'Frozen Peas (500g)', description: 'Flash-frozen green peas', category: 'frozen', pricePaise: 7000, stock: 40 },
  { name: 'Frozen Mixed Vegetables (500g)', description: 'Carrot, peas and corn mix', category: 'frozen', pricePaise: 7500, stock: 40 },
  { name: 'Ice Cream Tub (500ml)', description: 'Vanilla ice cream', category: 'frozen', pricePaise: 20000, stock: 1 },
  { name: 'Frozen Pizza', description: 'Margherita frozen pizza', category: 'frozen', pricePaise: 25000, stock: 20 },
  { name: 'Frozen French Fries (1kg)', description: 'Crinkle-cut fries', category: 'frozen', pricePaise: 11000, stock: 35 },
  { name: 'Frozen Chicken Nuggets (500g)', description: 'Breaded chicken nuggets', category: 'frozen', pricePaise: 18000, stock: 25 },
  { name: 'Frozen Paratha (5-pack)', description: 'Whole wheat flatbread', category: 'frozen', pricePaise: 9500, stock: 30 },
  { name: 'Frozen Corn (500g)', description: 'Sweet corn kernels', category: 'frozen', pricePaise: 6500, stock: 40 },
  { name: 'Frozen Berries Mix (400g)', description: 'Strawberry, blueberry, raspberry mix', category: 'frozen', pricePaise: 16000, stock: 1 },
];

export async function seedProducts() {
  for (const product of PRODUCTS) {
    await Product.findOneAndUpdate(
      { name: product.name },
      { $set: product },
      { upsert: true, setDefaultsOnInsert: true, runValidators: true }
    );
  }
  return PRODUCTS.length;
}

async function run() {
  const env = loadEnv();
  await mongoose.connect(env.MONGODB_URI);

  try {
    const count = await seedProducts();
    console.log(`Seeded ${count} products into database "${mongoose.connection.name}".`);
  } finally {
    await mongoose.disconnect();
  }
}

const isDirectRun =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  run().catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  });
}
