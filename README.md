# 🧟 Spooky Festival: Market of the Undead

> **It's Quadruple Witching Day on Wall Street. The market opens. Who turns first?**

A Halloween-themed stock market visualization that transforms financial data into a zombie chase.

Built for **Kiroween 2026 — Costume Contest**.

## 🎃 Overview

Financial dashboards usually represent market movements through numbers, charts, and colors. What if stocks were characters trying to survive a zombie outbreak instead?

**Spooky Festival: Market of the Undead** visualizes the relative performance of stocks within a selected market group through an animated survival scenario.

Falling stocks become zombies, the worst-performing stock becomes the boss, and recovering stocks receive a chance to become human again.

The horror theme is not just decoration — it is part of the data visualization itself.

## 🧬 Market Survival Rules

Each character represents a stock, and its behavior reflects its percentage change relative to the previous trading day's closing price.

| Market Condition | Character State |
|---|---|
| Strong positive performance (≥ +1%) | Safe |
| Positive performance | Survivor |
| No change | Neutral |
| Negative performance | Zombie |
| Largest negative return | Boss |
| Recovery from negative to positive | Vaccine & Rescue |

Character movement speed and position change according to market performance, allowing users to visually compare stocks within the same group.

Infection and recovery animations represent observed price transitions, not actual causal relationships between stocks.

## ✨ Features

### Historical Replay

Explore predefined historical trading sessions and watch market movements unfold as an animated zombie chase.

### Custom Replay

Select a trading date and stock group to retrieve historical market data through the Alpaca API.

### Live Market

- Retrieves the latest available market data.
- Refreshes stock prices every 60 seconds.
- Updates character states and formations as market conditions change.
- Keeps the animated environment running even when the market is closed.
- Supports pausing and resuming the animation.

### Quadruple Witching Day

Special trading sessions feature a supernatural atmosphere inspired by the financial market event known as Quadruple Witching Day.

Stocks crossing into negative territory may become cursed, accompanied by purple visual effects and flying witches.

### Infection & Recovery

- The boss chases newly infected characters.
- Infected characters gradually transform into zombies.
- Recovering stocks receive a vaccine and helicopter rescue.
- Rescued characters return to the survivor formation.

### Inspect Mode

Select any character to examine its market information while the surrounding animation slows down.

- Stock ticker
- Percentage change
- Character status
- Price change history
- Observed infection and recovery events
- Relative performance of other stocks

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Animation | Canvas API, CSS |
| Backend | Python, FastAPI |
| Market Data | Alpaca Market Data API — IEX |
| HTTP Client | HTTPX |
| Configuration | python-dotenv |
| Version Control | Git, GitHub |

## ⚙️ System Architecture

```text
Alpaca Market Data API
          │
          ▼
     FastAPI Backend
          │
          ├── Historical Data Processing
          ├── Percentage Change Calculation
          └── Live Market Updates
          │
          ▼
    JavaScript Frontend
          │
          ├── Character State Management
          ├── Animation Engine
          ├── Market Statistics
          └── Inspect Mode
```

## 📁 Project Structure

```text
Spooky-Festival/
├── assets/
│   └── characters/
├── backend/
│   ├── main.py
│   └── .env
├── css/
│   └── style.css
├── data/
│   └── scenarios.json
├── js/
│   └── app.js
├── index.html
├── .gitignore
└── README.md
```

## 🚀 Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/02som/Spooky-Festival.git
cd Spooky-Festival
```

### 2. Set up the backend

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment and install the dependencies.

```bash
pip install -r requirements.txt
```

### 3. Configure environment variables

Copy `backend/.env.example` to `backend/.env` and set Alpaca Paper credentials.

```env
ALPACA_API_KEY=your_api_key
ALPACA_SECRET_KEY=your_secret_key
ALPACA_ENDPOINT=https://paper-api.alpaca.markets/v2
ALPACA_FEED=iex
```

API credentials must remain private and should never be committed to the repository.

### 4. Start the app

From `backend/`:

```bash
python -m uvicorn main:app --reload --port 8000
```

Open `http://127.0.0.1:8000` — FastAPI serves both the API and the static frontend.

Alternatively, open `index.html` with Live Server (port 5500) for frontend-only Historical Replay; Custom/Live still need the API on port 8000.

## 🌐 Deploy (Kiroween)

One public HTTPS URL serves UI + API (Render Blueprint: `render.yaml`).

1. Push this repo to GitHub (public).
2. On [Render](https://render.com): **New → Blueprint** → select this repository.
3. Set secret env vars when prompted: `ALPACA_API_KEY`, `ALPACA_SECRET_KEY`.
4. After deploy, open the Render URL — Historical / Custom / Live should work there.

Free Render services may sleep after idle; the first request can take ~1 minute to wake.

## 🤖 AI-Assisted Development

This project was developed using an AI-assisted prototyping workflow.

Generative AI was used to support code implementation, debugging, visual asset creation, and documentation. The team defined the project concept, market-to-character rules, interaction design, and overall user experience.

## ⚠️ Limitations

- Market data is based on the Alpaca IEX feed rather than consolidated exchange data.
- Data availability and update timestamps may vary between stocks.
- Live Market uses periodic polling rather than tick-by-tick streaming.
- Infection and recovery are visual metaphors for market movements.
- The application is an experimental visualization, not a financial analysis or trading tool.

## 🔮 Future Improvements

- Improved market data caching and request efficiency
- Additional stock groups and market scenarios
- More detailed character animations and environmental effects
- Expanded market data coverage
- Improved mobile responsiveness

## 👥 Team

| Member | Role |
|---|---|
| Somin Lee | Project Lead, Planning, Frontend & Integration |
| Jisu Han | Backend, Data Processing & Deployment |
| Hyunju Oh | Visual Design & Character Assets |

---


## Third-Party Assets

- **Departure Mono** by Helena Zhang
  - License: SIL Open Font License 1.1
  - https://departuremono.com/