# Foodie - Full-Stack Online Food Ordering System

A full-stack food ordering project using Node.js, Express.js, MySQL, HTML, CSS and JavaScript.

## Features

### Customer
- Register and log in
- Browse food menu
- Search and filter by category
- Add items to cart and update quantities
- Place orders with delivery details
- View order history and order status

### Admin
- Admin-only dashboard
- Add food items
- View customer orders
- Update order status

## Requirements
- Node.js (LTS recommended)
- MySQL Server
- VS Code (recommended)

## Setup on Windows

### 1. Create the database
Open MySQL Workbench or MySQL Command Line and run the contents of `database.sql`.

### 2. Configure environment
Copy `.env.example` and rename the copy to `.env`.
Edit `.env` and enter your MySQL password:

```env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=foodie_db
SESSION_SECRET=use_a_long_random_secret
```

Do not upload `.env` to GitHub. It contains private configuration.

### 3. Install packages
Open the project folder in VS Code terminal:

```bash
npm install
```

### 4. Start the server

```bash
npm start
```

Open this address in your browser:

`http://localhost:3000`

## Create an admin account

1. Register a normal account through the website.
2. In MySQL Workbench, run this query using the email you registered:

```sql
USE foodie_db;
UPDATE users
SET role = 'admin'
WHERE email = 'your-email@example.com';
```

3. Log out and log in again. The Admin button will appear.

## GitHub

Create a new empty GitHub repository, then run these commands in the project folder:

```bash
git init
git add .
git commit -m "Create full-stack food ordering system"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/foodie-fullstack.git
git push -u origin main
```

## Important notes

- This is a learning/demo project. It does not process online payments.
- Configure HTTPS, CSRF protection, rate limiting, secure production session storage, validation and backups before public deployment.
- Never commit `.env`, database passwords, session secrets or real customer data.
- The included session store uses MySQL; use a production-grade session configuration and cookie settings when deploying.
