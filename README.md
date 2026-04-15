# MunchMap

Welcome to MunchMap! Munchmap is a restaurant recommendation web app that runs on React and Django. This guide will help you set up the project locally.

## Project Structure
The project is split into two main directories:
- `backend/`: Django-based API and Postgres database.
- `frontend/`: React-based web application.

---

## ⚙️ Backend Setup

The backend runs on **Django** and uses **PostgreSQL (psql)** as the database.

### 1. Environment Setup
1. Open a terminal and navigate to the `backend` directory:
   ```bash
   cd backend
   ```
2. Create a virtual environment:
   ```bash
   python -m venv venv
   ```
3. Activate the virtual environment:
   - **Windows:** `venv\Scripts\activate`
   - **Mac/Linux:** `source venv/bin/activate`

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

### 3. Database Configuration
Ensure PostgreSQL is running on your machine and you have created an empty database. 
You will also need to configure your environment variables. Create a `.env` file in the `backend` directory containing your database credentials. Make sure you set `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, and `DB_PORT`.

### 4. Run Migrations
Apply the initial migrations to set up the database schema:
```bash
python manage.py migrate
```

### 5. Populate the Database
To populate the database with initial restaurant data, attributes, reviews, and quality scores, run the following management commands sequentially from the `backend` directory:
```bash
python manage.py import_restaurants
python manage.py import_attributes
python manage.py import_reviews
python manage.py get_quality_scores
```

*Note on the Similarity Model: The similarity recommendation model already exists and is configured, but it is primarily trained on a 10k dataset partition for now.*

---

## 🎨 Frontend Setup

The frontend is a modern web application.

### 1. Install Dependencies
Open a *new* terminal, navigate to the `frontend` directory, and install the npm packages:
```bash
cd frontend
npm i
```

### 2. Run the Development Server
Start the frontend development server:
```bash
npm run dev
```

You should now be able to access the app at `http://localhost:5173` (or the port specified in your terminal).

---

Enjoy MunchMap!
