CREATE DATABASE IF NOT EXISTS foodie_db;
USE foodie_db;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('customer','admin') NOT NULL DEFAULT 'customer',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS foods (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  description TEXT,
  category VARCHAR(80) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  image_url TEXT,
  available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  customer_name VARCHAR(100) NOT NULL,
  phone VARCHAR(25) NOT NULL,
  address TEXT NOT NULL,
  total DECIMAL(10,2) NOT NULL,
  status ENUM('Pending','Preparing','Out for Delivery','Delivered','Cancelled') NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  food_id INT NOT NULL,
  food_name VARCHAR(150) NOT NULL,
  quantity INT NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (food_id) REFERENCES foods(id)
);

INSERT INTO foods (name, description, category, price, image_url) VALUES
('Margherita Pizza','Cheese, tomato and fresh basil.','Pizza',249,'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=700'),
('Farmhouse Pizza','Loaded with vegetables and cheese.','Pizza',329,'https://images.unsplash.com/photo-1604382355076-af4b0eb60143?w=700'),
('Veg Burger','Crispy veggie patty with fresh toppings.','Burger',149,'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=700'),
('Chicken Burger','Juicy chicken patty and special sauce.','Burger',199,'https://images.unsplash.com/photo-1553979459-d2229ba7433a?w=700'),
('Paneer Biryani','Aromatic rice with spiced paneer.','Biryani',229,'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?w=700'),
('Chicken Biryani','Traditional biryani with fragrant spices.','Biryani',279,'https://images.unsplash.com/photo-1563379091339-03246963d96c?w=700'),
('French Fries','Golden, crispy and lightly salted.','Sides',99,'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=700'),
('Chocolate Brownie','Rich chocolate brownie.','Dessert',129,'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=700'),
('Cold Coffee','Chilled creamy coffee.','Drinks',119,'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=700');
