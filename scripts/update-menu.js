import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, writeBatch, setDoc } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAvRIsrB6tmuE7uGxhs2TqpQI_ekbxNghY",
  authDomain: "swastikrestrobill.firebaseapp.com",
  projectId: "swastikrestrobill",
  storageBucket: "swastikrestrobill.firebasestorage.app",
  messagingSenderId: "595463838512",
  appId: "1:595463838512:web:9299d2573eb5bcf4b586f5",
  measurementId: "G-0YP0DLKLKJ"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const newMenuData = {
  "restaurantName": "The Food Therapy",
  "menuCategories": [
    {
      "category": "Hot & Cold Beverages",
      "items": [
        { "name": "Cold Coffee", "price": "89" },
        { "name": "Espresso Coffee", "price": "35" },
        { "name": "Black Coffee", "price": "29" },
        { "name": "Hot Coffee", "price": "25" },
        { "name": "Milk Masala Tea", "price": "20" },
        { "name": "Black Tea", "price": "15" }
      ]
    },
    {
      "category": "Shakes",
      "items": [
        { "name": "Oreo Shake", "price_without_ice_cream": "99", "price_with_ice_cream": "129" },
        { "name": "Strawberry Shake", "price_without_ice_cream": "99", "price_with_ice_cream": "129" },
        { "name": "Chocolate Shake", "price_without_ice_cream": "89", "price_with_ice_cream": "129" },
        { "name": "Butterscotch Shake", "price_without_ice_cream": "89", "price_with_ice_cream": "119" },
        { "name": "Pineapple Shake", "price_without_ice_cream": "89", "price_with_ice_cream": "119" },
        { "name": "Vanilla Shake", "price_without_ice_cream": "89", "price_with_ice_cream": "119" },
        { "name": "Cold Coffee Shake", "price_without_ice_cream": "79", "price_with_ice_cream": "109" }
      ]
    },
    {
      "category": "Ice Cream",
      "items": [
        { "name": "Strawberry", "price": "49" },
        { "name": "Chocolate", "price": "49" },
        { "name": "American Nut", "price": "49" },
        { "name": "Butterscotch", "price": "45" },
        { "name": "Pineapple", "price": "45" },
        { "name": "Vanilla", "price": "35" }
      ]
    },
    {
      "category": "Breakfast & Morning Delights",
      "items": [
        { "name": "Upma", "price": "109" },
        { "name": "Puri Bhaji", "price": "109" },
        { "name": "Chole Bhature", "price": "109" },
        { "name": "Paneer Paratha (with curd)", "price": "109" },
        { "name": "Aloo Paratha (with curd & pickle)", "price": "99" },
        { "name": "Pyaz Parotha (with curd)", "price": "99" },
        { "name": "Masala Dosa", "price": "89" },
        { "name": "Veg Sandwich", "price": "79" },
        { "name": "Idli Sambar (2 pcs)", "price": "69" },
        { "name": "Poha", "price": "69" },
        { "name": "Butter Toast (2 pcs)", "price": "49" }
      ]
    },
    {
      "category": "Breakfast Combos",
      "items": [
        { "name": "Veg Grilled Sandwich + Cold Coffee", "price": "149" },
        { "name": "Masala Dosa + Coffee", "price": "139" },
        { "name": "Paneer Paratha + Curd + Tea", "price": "129" },
        { "name": "Veg Sandwich + Tea / Coffee", "price": "119" },
        { "name": "Idli Sambar (2 pcs) + Coffee", "price": "99" },
        { "name": "Aloo Paratha + Curd + Tea", "price": "99" },
        { "name": "Veg Sandwich + Tea / Coffee (Small)", "price": "89" },
        { "name": "Poha + Tea", "price": "79" },
        { "name": "Butter Toast (2 pcs) + Tea", "price": "69" }
      ]
    },
    {
      "category": "Pizza",
      "items": [
        { "name": "The Food Therapy Special Pizza", "price": "199" },
        { "name": "Cheese Chilli Pizza", "price": "179" },
        { "name": "Paneer Lovers Pizza", "price": "169" },
        { "name": "Mushroom Pizza", "price": "169" },
        { "name": "Achari Pizza", "price": "159" },
        { "name": "Onion Capsicum", "price": "159" },
        { "name": "Margherita Pizza", "price": "139" }
      ]
    },
    {
      "category": "Burger",
      "items": [
        { "name": "Paneer Tikka Burger", "price": "139" },
        { "name": "Cheese Burger", "price": "119" },
        { "name": "Aalu Tikki Burger", "price": "74" },
        { "name": "Classic Veg Burger", "price": "64" }
      ]
    },
    {
      "category": "Sandwich",
      "items": [
        { "name": "Mushroom Veg Sandwich", "price": "139" },
        { "name": "Veg Cheese Sandwich", "price": "129" },
        { "name": "Veg Cheese & Corn Sandwich", "price": "129" },
        { "name": "Veg Grilled Sandwich", "price": "89" },
        { "name": "Simple Veg Sandwich", "price": "79" }
      ]
    },
    {
      "category": "Pasta",
      "items": [
        { "name": "Peri Peri Pasta", "price": "150" },
        { "name": "Cheesy Veg Pasta", "price": "139" },
        { "name": "White Sauce Pasta", "price": "139" },
        { "name": "Red Sauce Pasta", "price": "129" }
      ]
    },
    {
      "category": "Chinese Delights",
      "items": [
        { "name": "Chilli Paneer Gravy", "price": "149" },
        { "name": "Triple Schezwan Rice", "price": "149" },
        { "name": "Chilli Mushroom Gravy", "price": "139" },
        { "name": "Veg Balls in Hot Garlic Sauce", "price": "129" },
        { "name": "Singapore Noodles", "price": "119" },
        { "name": "Paneer Fried Rice", "price": "119" },
        { "name": "Veg Manchurian Gravy", "price": "119" },
        { "name": "Crispy Corn", "price": "119" },
        { "name": "Schezwan Noodles", "price": "109" },
        { "name": "Chilli Garlic Noodles", "price": "109" },
        { "name": "Schezwan Fried Rice", "price": "109" },
        { "name": "Crispy Chilli Potato", "price": "109" },
        { "name": "Veg Hakka Noodles", "price": "99" },
        { "name": "Veg Manchow Soup", "price": "99" },
        { "name": "Hot & Sour Soup", "price": "99" },
        { "name": "Veg Fried Rice", "price": "99" },
        { "name": "Veg Spring Rolls", "price": "99" },
        { "name": "Sweet Corn Soup", "price": "89" },
        { "name": "Clear Veg Soup", "price": "79" }
      ]
    },
    {
      "category": "Southern Delights",
      "items": [
        { "name": "Paneer Dosa", "price": "149" },
        { "name": "Cheese Masala Dosa", "price": "139" },
        { "name": "Butter Masala Dosa", "price": "129" },
        { "name": "Masala Dosa", "price": "119" },
        { "name": "Veg Uttapam", "price": "109" },
        { "name": "Plain Dosa", "price": "99" },
        { "name": "Medu Vada (2 pcs)", "price": "89" },
        { "name": "Idli Sambar (2 pcs)", "price": "79" }
      ]
    },
    {
      "category": "Gujarat Delights & Special Combos",
      "items": [
        { "name": "Gujarati Snack Platter", "price": "149" },
        { "name": "Fafda + Jalebi Combo", "price": "129" },
        { "name": "Fafda (with chutney)", "price": "99" },
        { "name": "Sev Khamani", "price": "89" },
        { "name": "Khaman Dhokla", "price": "79" },
        { "name": "Thepla (2 pcs)", "price": "79" }
      ]
    },
    {
      "category": "Rice Bowls & Biryani",
      "items": [
        { "name": "Paneer Biryani", "price": "179" },
        { "name": "Shahi Paneer Rice", "price": "179" },
        { "name": "Paneer Butter Masala Rice", "price": "169" },
        { "name": "Hyderabadi Veg Biryani", "price": "169" },
        { "name": "Veg Biryani", "price": "149" },
        { "name": "Mix Veg Curry Rice", "price": "149" },
        { "name": "Dal Tadka Rice", "price": "139" },
        { "name": "Rajma Rice", "price": "139" },
        { "name": "Chole Rice", "price": "139" },
        { "name": "Dal Fry Rice", "price": "129" },
        { "name": "Kadhi Chawal", "price": "129" },
        { "name": "Masala Rice", "price": "119" },
        { "name": "Tomato Rice", "price": "109" },
        { "name": "Lemon Rice", "price": "99" },
        { "name": "Curd Rice", "price": "99" }
      ]
    },
    {
      "category": "Veg Curries (Main Course)",
      "items": [
        { "name": "Kaju Curry", "price": "199" },
        { "name": "Kaju Masala", "price": "199" },
        { "name": "Kaju Dakh", "price": "199" },
        { "name": "Malai Kofta", "price": "199" },
        { "name": "Shahi Kofta", "price": "199" },
        { "name": "Veg Kolhapuri", "price": "199" },
        { "name": "Mushroom Masala", "price": "199" },
        { "name": "Dal Makhani", "price": "159" },
        { "name": "Rajasthani Gatta", "price": "159" },
        { "name": "Rajma Sabji", "price": "159" },
        { "name": "Sev Tamatar", "price": "139" },
        { "name": "Mix Veg", "price": "139" },
        { "name": "Malai Pyaz", "price": "139" },
        { "name": "Rajasthani Kadhi", "price": "129" },
        { "name": "Chana Masala", "price": "129" },
        { "name": "Dal Tadka", "price": "129" },
        { "name": "Dal Fry", "price": "119" },
        { "name": "Chutney (Lasun Pyaz)", "price": "79" }
      ]
    },
    {
      "category": "Paneer Curries",
      "items": [
        { "name": "Paneer Tikka Masala", "price": "199" },
        { "name": "Kadai Paneer", "price": "199" },
        { "name": "Handi Paneer", "price": "199" },
        { "name": "Matar Paneer", "price": "199" },
        { "name": "Paneer Butter Masala", "price": "189" },
        { "name": "Shahi Paneer", "price": "189" },
        { "name": "Paneer Do Pyaza", "price": "189" }
      ]
    },
    {
      "category": "Tandoor & Chapati",
      "items": [
        { "name": "Cheese Garlic Naan", "price": "60" },
        { "name": "Stuffed Naan", "price": "60" },
        { "name": "Cheese Naan", "price": "60" },
        { "name": "Garlic Naan", "price": "50" },
        { "name": "Naan [Plain/Butter]", "price": "40" },
        { "name": "Laccha Paratha", "price": "30" },
        { "name": "Tandoori Roti [Plain/Ghee]", "price": "15-20" },
        { "name": "Plain Roti", "price": "12" }
      ]
    },
    {
      "category": "Salad, Papad & Snacks",
      "items": [
        { "name": "Roasted Papad", "price": "189" },
        { "name": "Plain Papad", "price": "129" },
        { "name": "Onion Salad", "price": "109" },
        { "name": "Special Veg Salad", "price": "109" },
        { "name": "Paneer Pakoda", "price": "79" },
        { "name": "Masala Maggi", "price": "79" },
        { "name": "Green Salad", "price": "60" },
        { "name": "Cucumber Salad", "price": "50" },
        { "name": "Special Masala Papad", "price": "50" },
        { "name": "Plain Maggi", "price": "40" },
        { "name": "Peanut Masala", "price": "30" },
        { "name": "Veg Pakoda", "price": "30" },
        { "name": "Pyaz Pakoda", "price": "30" }
      ]
    },
    {
      "category": "Yogurt Specials",
      "items": [
        { "name": "Fried Raita", "price": "49" },
        { "name": "Veg Raita", "price": "39" },
        { "name": "Boondi Raita", "price": "39" },
        { "name": "Lassi", "price": "39" },
        { "name": "Plain Dahi", "price": "29" },
        { "name": "Masala Chach", "price": "29" }
      ]
    },
    {
      "category": "Special Combos & Meals",
      "items": [
        { "name": "Trio Combo (3 Burgers, 3 Fries, 3 Cold Drinks)", "price": "449" },
        { "name": "Couple Combo (2 Burger/Sandwich, 2 Fries, 2 Cold Drinks)", "price": "349" },
        { "name": "Special Combo (Rice + Paneer + Raita)", "price": "189" },
        { "name": "Mini Veg Thali (Rice + Dal + Currie Raita)", "price": "159" },
        { "name": "Large TFD Special Paratha with Cold Coffee", "price": "199" },
        { "name": "Large TFD Special Paratha with Cold Drink", "price": "149" },
        { "name": "Burger + Fries + Drink", "price": "149" },
        { "name": "Morning Snack Combo (Tea/Coffee + Sandwich/Burger) [9-12]", "price": "149" }
      ]
    },
    {
      "category": "Student Special (ID verification appreciated)",
      "items": [
        { "name": "Sandwich", "price": "59" },
        { "name": "Masala Maggi", "price": "59" },
        { "name": "Steamed Momos", "price": "59" },
        { "name": "Manchurian", "price": "59" },
        { "name": "Paneer Roll", "price": "59" },
        { "name": "Margherita Pizza", "price": "49" },
        { "name": "French Fries", "price": "49" },
        { "name": "Peri Peri French Fries", "price": "49" },
        { "name": "Veg Burger", "price": "49" },
        { "name": "Fried Momos", "price": "49" },
        { "name": "Chow Mein", "price": "49" },
        { "name": "Coffee", "price": "39" }
      ]
    },
    {
      "category": "Event Catering",
      "items": [
        { "name": "Birthday Booking (Pre-Booking) - Includes Cake & Decorations", "price": "1999" },
        { "name": "Unlimited Combo (Per Person)", "price": "499" }
      ]
    }
  ]
};

async function updateMenu() {
  try {
    console.log("Starting menu update for 'The Food Therapy'...");

    // 1. Delete existing menuItems
    const menuItemsSnap = await getDocs(collection(db, "menuItems"));
    const menuItemsBatch = writeBatch(db);
    menuItemsSnap.docs.forEach(d => {
      menuItemsBatch.delete(d.ref);
    });
    await menuItemsBatch.commit();
    console.log("Deleted existing menuItems.");

    // 2. Delete existing categories
    const categoriesSnap = await getDocs(collection(db, "categories"));
    const categoriesBatch = writeBatch(db);
    categoriesSnap.docs.forEach(d => {
      categoriesBatch.delete(d.ref);
    });
    await categoriesBatch.commit();
    console.log("Deleted existing categories.");

    // 3. Add new categories and menuItems
    let catSortOrder = 1;
    for (const catObj of newMenuData.menuCategories) {
      // Add category doc
      const catRef = doc(collection(db, "categories"));
      await setDoc(catRef, {
        name: catObj.category,
        sortOrder: catSortOrder++,
        isActive: true
      });
      console.log(`Added category: ${catObj.category}`);

      // Add menu items for this category
      const itemBatch = writeBatch(db);
      for (const item of catObj.items) {
        if (item.price_without_ice_cream && item.price_with_ice_cream) {
          // Item 1: Without Ice cream
          const ref1 = doc(collection(db, "menuItems"));
          itemBatch.set(ref1, {
            name: `${item.name} (w/o Ice Cream)`,
            category: catObj.category,
            price: parseFloat(item.price_without_ice_cream),
            imageUrl: "",
            status: "Available",
            costPrice: 0,
            taxRate: 5,
            isVeg: true,
            preparationTimeMin: 10,
            createdAt: new Date().toISOString()
          });

          // Item 2: With Ice cream
          const ref2 = doc(collection(db, "menuItems"));
          itemBatch.set(ref2, {
            name: `${item.name} (with Ice Cream)`,
            category: catObj.category,
            price: parseFloat(item.price_with_ice_cream),
            imageUrl: "",
            status: "Available",
            costPrice: 0,
            taxRate: 5,
            isVeg: true,
            preparationTimeMin: 10,
            createdAt: new Date().toISOString()
          });
        } else if (item.name.includes("Tandoori Roti") && item.price === "15-20") {
          const ref1 = doc(collection(db, "menuItems"));
          itemBatch.set(ref1, {
            name: "Tandoori Roti (Plain)",
            category: catObj.category,
            price: 15,
            imageUrl: "",
            status: "Available",
            costPrice: 0,
            taxRate: 5,
            isVeg: true,
            preparationTimeMin: 5,
            createdAt: new Date().toISOString()
          });

          const ref2 = doc(collection(db, "menuItems"));
          itemBatch.set(ref2, {
            name: "Tandoori Roti (Ghee)",
            category: catObj.category,
            price: 20,
            imageUrl: "",
            status: "Available",
            costPrice: 0,
            taxRate: 5,
            isVeg: true,
            preparationTimeMin: 5,
            createdAt: new Date().toISOString()
          });
        } else {
          const itemPrice = parseFloat(item.price) || 0;
          const itemRef = doc(collection(db, "menuItems"));
          itemBatch.set(itemRef, {
            name: item.name,
            category: catObj.category,
            price: itemPrice,
            imageUrl: "",
            status: "Available",
            costPrice: 0,
            taxRate: 5,
            isVeg: true,
            preparationTimeMin: 10,
            createdAt: new Date().toISOString()
          });
        }
      }
      await itemBatch.commit();
      console.log(`Added menu items for category: ${catObj.category}`);
    }

    // 4. Update settings
    await setDoc(doc(db, "settings", "1"), {
      restaurantName: "The Food Therapy",
      receiptHeader: "The Food Therapy Cafe"
    }, { merge: true });
    console.log("Updated settings for 'The Food Therapy'.");

    console.log("Menu update completed successfully!");
    process.exit(0);
  } catch (error) {
    console.error("Menu update failed:", error);
    process.exit(1);
  }
}

updateMenu();
