export type Category = {
  id: string;
  label: string;
  icon: string;
};

export type Product = {
  id: string;
  sku: string;
  name: string;
  category: Category["id"];
  price: number;
  stock: number;
  unit: string;
  accent: string;
  emoji: string;
  image: string;
  imagePosition: string;
};

export const categories: Category[] = [
  { id: "all", label: "Tous", icon: "✦" },
  { id: "bakery", label: "Biscuits", icon: "◫" },
  { id: "drinks", label: "Boissons", icon: "◉" },
  { id: "snacks", label: "Snacks", icon: "◇" },
  { id: "grocery", label: "Épicerie", icon: "▦" },
  { id: "juice", label: "Jus", icon: "◒" },
  { id: "hot-drinks", label: "Boissons chaudes", icon: "♨" },
  { id: "hygiene", label: "Hygiène", icon: "✣" },
  { id: "home", label: "Maison", icon: "⌂" },
];

export const products: Product[] = [
  { id: "biscuit", sku: "BIS-001", name: "Biscuit 100 g", category: "bakery", price: 4.8, stock: 17, unit: "Paquet", accent: "#fff0dc", emoji: "🍪", image: "/products/biscuit.png", imagePosition: "50% 50%" },
  { id: "water", sku: "BOI-001", name: "Eau minérale 1 L", category: "drinks", price: 6, stock: 40, unit: "Unité", accent: "#dff3fb", emoji: "💧", image: "/products/water.png", imagePosition: "50% 46%" },
  { id: "juice", sku: "JUS-001", name: "Jus d'orange 1 L", category: "juice", price: 14.4, stock: 25, unit: "Unité", accent: "#fff0d8", emoji: "🍊", image: "/products/drinks.png", imagePosition: "50% 50%" },
  { id: "coffee", sku: "CHA-001", name: "Café moulu 250 g", category: "hot-drinks", price: 18, stock: 12, unit: "Paquet", accent: "#efe1d5", emoji: "☕", image: "/products/coffee.png", imagePosition: "50% 50%" },
  { id: "chips", sku: "SNA-001", name: "Chips salées 100 g", category: "snacks", price: 9.6, stock: 35, unit: "Paquet", accent: "#fff0b8", emoji: "🥔", image: "/products/snacks.png", imagePosition: "50% 18%" },
  { id: "chocolate", sku: "SNA-002", name: "Chocolat 100 g", category: "snacks", price: 15, stock: 20, unit: "Tablette", accent: "#ead7c8", emoji: "🍫", image: "/products/snacks.png", imagePosition: "50% 88%" },
  { id: "pasta", sku: "EPI-001", name: "Pâtes 500 g", category: "grocery", price: 13.2, stock: 50, unit: "Paquet", accent: "#fff0cd", emoji: "🍝", image: "/products/grocery.png", imagePosition: "5% 55%" },
  { id: "rice", sku: "EPI-002", name: "Riz 1 kg", category: "grocery", price: 21.6, stock: 40, unit: "Sac", accent: "#f1eadb", emoji: "🍚", image: "/products/grocery.png", imagePosition: "52% 50%" },
  { id: "soap", sku: "HYG-001", name: "Savon doux 100 g", category: "hygiene", price: 3.6, stock: 23, unit: "Unité", accent: "#d9f4f0", emoji: "🧼", image: "/products/soap.png", imagePosition: "50% 54%" },
  { id: "toothpaste", sku: "HYG-002", name: "Dentifrice 75 ml", category: "hygiene", price: 19.2, stock: 24, unit: "Unité", accent: "#e8f4fb", emoji: "🪥", image: "/products/home.png", imagePosition: "84% 50%" },
  { id: "batteries", sku: "MAI-001", name: "Piles AA x4", category: "home", price: 36, stock: 15, unit: "Paquet", accent: "#e8f4fb", emoji: "🔋", image: "/products/home.png", imagePosition: "14% 50%" },
  { id: "paper", sku: "MAI-002", name: "Papier toilette x4", category: "home", price: 26.4, stock: 20, unit: "Paquet", accent: "#edf6f8", emoji: "🧻", image: "/products/home.png", imagePosition: "50% 50%" },
];

export function filterProducts(category: string, query: string) {
  return filterProductList(products, category, query);
}

export function filterProductList(productList: Product[], category: string, query: string) {
  const normalizedQuery = query.trim().toLocaleLowerCase("fr");

  return productList.filter((product) => {
    const matchesCategory = category === "all" || product.category === category;
    const matchesQuery = !normalizedQuery || product.name.toLocaleLowerCase("fr").includes(normalizedQuery);
    return matchesCategory && matchesQuery;
  });
}

export function formatMoney(value: number) {
  return new Intl.NumberFormat("fr-MA", {
    style: "currency",
    currency: "MAD",
    minimumFractionDigits: 2,
  }).format(value);
}

