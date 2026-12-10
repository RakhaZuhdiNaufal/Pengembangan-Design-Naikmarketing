// Map ikon eksplisit
import {
  // Ikon categories.js
  Baby, Bike, BookOpen, Bot, Briefcase, Building, CalendarDays, Camera, Car,
  Cloud, Coffee, Dumbbell, Flame, Flower, Gamepad2, Gem, GraduationCap, Heart,
  Home, Hotel, Leaf, Mic, Moon, Network, Paperclip, PawPrint, Plane, Printer,
  Rocket, Scissors, Shirt, ShoppingBag, Smartphone, Snowflake, Sofa, Sparkles,
  Stethoscope, Store, TrendingUp, Tv, User, UtensilsCrossed, Vote,
  // carouselDemos.js
  GitCompareArrows, Newspaper, Tag,
  // menuFBDemos.js
  Cake, Cookie, Fish, IceCream, Salad, Soup, Wheat,
} from 'lucide-react';

export const DEMO_ICONS = {
  Baby, Bike, BookOpen, Bot, Briefcase, Building, CalendarDays, Camera, Car,
  Cloud, Coffee, Dumbbell, Flame, Flower, Gamepad2, Gem, GraduationCap, Heart,
  Home, Hotel, Leaf, Mic, Moon, Network, Paperclip, PawPrint, Plane, Printer,
  Rocket, Scissors, Shirt, ShoppingBag, Smartphone, Snowflake, Sofa, Sparkles,
  Stethoscope, Store, TrendingUp, Tv, User, UtensilsCrossed, Vote,
  GitCompareArrows, Newspaper, Tag,
  Cake, Cookie, Fish, IceCream, Salad, Soup, Wheat,
};

/* Ikon by-name */
export function getDemoIcon(name, fallback = Sparkles) {
  return DEMO_ICONS[name] || fallback;
}
