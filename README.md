# 🧟 Spooky Festival: Market of the Undead

> It's Quadruple Witching Day on Wall Street. The market opens. Who turns first?

A Halloween-themed stock market visualization that transforms financial data into an animated zombie survival scenario.

**Built for Kiroween 2026 — Costume Contest.**

## 🚀 [Launch the Live Demo](https://spooky-festival.onrender.com/)

**No installation, login, or API credentials required.** Open the demo, select Historical Replay, and press Play. Enable SOUND for the full experience.

> The free Render service may take approximately one minute to wake up after inactivity.

## 🎃 Overview

Financial dashboards usually represent market movements through numbers, charts, and colors. What if stocks were characters trying to survive a zombie outbreak instead?

**Spooky Festival: Market of the Undead** visualizes the relative performance of stocks within a selected market group through an interactive, pixel-art survival scenario.

Falling stocks become zombies, the worst-performing stock becomes the boss, and recovering stocks receive a vaccine and helicopter rescue.

The horror theme is not just decoration — it is part of the data visualization itself.

## 🧬 Market Survival Rules

Each character represents a stock, and its behavior reflects its percentage change relative to the previous trading day's closing price.

| **Market Condition**                     | **Character State** |
| ---------------------------------------- | ------------------- |
| Strong positive performance (≥ +1%)      | 🟢 Safe             |
| Positive performance (0% < change < +1%) | 🟡 Survivor         |
| No change (0%)                           | 🔵 Neutral          |
| Negative performance (< 0%)              | 🧟 Zombie           |
| Largest negative return                  | 🔴 Boss             |
| Recovery from negative to positive       | 💉 Vaccine & Rescue |

Character positions and movement speeds dynamically respond to market performance.

- Stronger-performing survivors lead the formation.
- Larger losses produce more aggressive infected characters.
- Survivors switch to escape animations when infected characters approach.
- Recovering stocks receive a vaccine and helicopter rescue before returning to the survivor formation.

Infection and recovery animations represent observed market transitions, not actual causal relationships between stocks.

## ✨ Features

### 📼 Historical Replay

Explore predefined historical trading sessions and watch market movements unfold as an animated zombie chase.

- Play, pause, and restart historical scenarios.
- Navigate market observations using an interactive timeline.
- Observe changes in character states and relative performance.

### 📅 Custom Replay

Select a trading date and stock group to retrieve historical market data through the Alpaca Market Data API.

Supported API stock groups include:

- Mega Cap Tech
- Semiconductors
- Software
- Banks
- Energy

### 📡 Live Market

Transform the latest available market data into an ongoing survival scenario.

- Automatic market data refresh every 60 seconds.
- Dynamic character states and formations.
- Market session and update status.
- Continuous environmental animation, even when the market is closed.
- Pause and resume controls.

### 🔮 Quadruple Witching Day

Special trading sessions feature a supernatural atmosphere inspired by Quadruple Witching Day.

- Four animated witches fly across the city.
- Stocks crossing into negative territory receive a supernatural curse.
- Purple visual effects distinguish cursed characters from ordinary infections.

### 🧟 Infection & Recovery

Market movements are represented through animated character interactions.

- Dynamic pursuit and escape animations.
- Proximity-based character movement.
- Boss attacks and gradual zombie transformations.
- Vaccine delivery and helicopter rescue.
- Reintegration of recovered characters into the survivor formation.

### 🏙️ Pixel-Art Environment

A continuously animated city provides the setting for the market survival scenario.

- Multi-frame character animations.
- Independent parallax city and road layers.
- State-specific character sprites and visual effects.
- Unified pixel typography using Departure Mono.

### 📊 Market Dashboard

Monitor the overall market scenario through an interactive dashboard.

- Market time in Eastern Time.
- Human, infected, and boss population counters.
- Dynamic stock watchlist.
- Color-coded character states and percentage changes.
- Direct access to individual stock inspections.

### 🔍 Inspect Mode

Select a character or a stock in the watchlist to examine its market information.

The surrounding environment slows to **0.15× speed**, while the selected character is enlarged and highlighted.

The inspection panel displays:

- Stock ticker and company name, when available.
- Current character state.
- Percentage change and observation time.
- Observed percentage-change history.
- Observed minimum and maximum returns.
- Infection and recovery event logs.
- Color-coded performance of related stocks.

### 🎵 Dynamic Background Music

Five looping soundtracks reflect peaceful, calm, warning, danger, and Witching Day conditions. Audio is hosted on Cloudflare R2, with crossfades and fallback handling designed to keep the simulation running even when audio fails. Sound is optional.

## 🛠️ Tech Stack

| **Layer**               | **Technology**               |
| ----------------------- | ---------------------------- |
| Frontend                | HTML, CSS, JavaScript        |
| Animation               | Canvas API, CSS              |
| Backend                 | Python, FastAPI              |
| Market Data             | Alpaca Market Data API — IEX |
| HTTP Client             | HTTPX                        |
| Configuration           | python-dotenv                |
| Typography              | Departure Mono               |
| Deployment              | Render                       |
| Audio Hosting           | Cloudflare R2                |
| Version Control         | Git, GitHub                  |
| AI-Assisted Development | Kiro, Generative AI          |

## ⚙️ System Architecture

```
             Alpaca Market Data API
                       │
                       ▼
                FastAPI Backend
                       │
          ┌────────────┼────────────┐
          │            │            │
      Historical    Market Data    Live Data
      Processing    Calculation    Retrieval
          │            │            │
          └────────────┼────────────┘
                       │
                       ▼
              JavaScript Frontend
                       │
          ┌────────────┼────────────┐
          │            │            │
      Character     Animation     Market
      State Logic    Engine       Dashboard
          │            │            │
          └────────────┼────────────┘
                       │
                       ▼
              Interactive Simulation

```

Predefined historical scenarios can also be loaded directly from bundled JSON datasets.

## 📁 Project Structure

```
Spooky-Festival/
├── .kiro/
│   ├── steering/
│   ├── specs/preload-and-audio-resilience/
│   └── hooks/check-js-on-save.json
├── assets/
│   ├── backgrounds/
│   ├── characters/
│   ├── effects/
│   ├── fonts/
│   ├── icons/
│   ├── name/
│   └── ui/
├── backend/
│   ├── alpaca_client.py
│   ├── cache.py
│   ├── config.py
│   ├── main.py
│   ├── market_logic.py
│   ├── sectors.py
│   ├── requirements.txt
│   └── .env.example
├── css/
│   └── style.css
├── data/
│   ├── historical/
│   └── scenarios.json
├── js/
│   ├── app.js
│   ├── audio.js
│   ├── config.js
│   ├── market-calendar.js
│   └── market-data.js
├── index.html
├── render.yaml
├── .gitignore
├── LICENSE
└── README.md

```

## 🚀 Getting Started

### 1. Clone the repository

```
git clone https://github.com/02som/Spooky-Festival.git
cd Spooky-Festival
```

### 2. Set up the backend

```
cd backend
python -m venv .venv
```

Activate the virtual environment.

**Windows (CMD)**

```
.venv\Scripts\activate
```

**macOS / Linux**

```
source .venv/bin/activate
```

Install the dependencies.

```
pip install -r requirements.txt
```

### 3. Configure environment variables

Copy `backend/.env.example` to `backend/.env` and configure your Alpaca credentials.

```
ALPACA_API_KEY=your_api_key
ALPACA_SECRET_KEY=your_secret_key
ALPACA_ENDPOINT=https://paper-api.alpaca.markets/v2
ALPACA_FEED=iex
```

API credentials must remain private and should never be committed to the repository.

### 4. Start the application

From the `backend/` directory:

```
python -m uvicorn main:app --reload --port 8000
```

Open:

[**http://127.0.0.1:8000**](http://127.0.0.1:8000/)

FastAPI serves both the API and the static frontend.

Alternatively, use Live Server on port 5500 for frontend-only Historical Replay. Custom Replay and Live Market require a running backend.

## 🌐 Deployment

The project supports deployment through a Render Blueprint using `render.yaml`.

A single public HTTPS endpoint serves both the frontend and backend API.

1. Push the repository to GitHub.
2. Open Render and select **New → Blueprint**.
3. Connect the repository.
4. Configure `ALPACA_API_KEY` and `ALPACA_SECRET_KEY` as secret environment variables.
5. Deploy and open the generated public URL.

Free Render services may enter an idle state. The initial request after inactivity may take approximately one minute.

## 🤖 Development with Kiro

We used Kiro during final code review, stabilization, and testing. Our team defined the concept, simulation rules, visual direction, and interaction design; other generative AI tools also supported prototyping and implementation.

- **Steering:** Six documents capture market-state rules, chase and bite behavior, helicopter rescue, Witching Day effects, and audio behavior.
- **Specs:** Requirements, design, and implementation tasks guided the removal of unused ticker-image loading and improvements to audio failure recovery and crossfades.
- **Agent Hooks:** A lightweight JavaScript file-change hook reports syntax, runtime, and local asset-reference issues without automatically modifying code. It was verified on file creation; editor-save behavior was not independently verified.

### Validation results

| Check | Reported result |
| --- | --- |
| Automated checks | 95 passed across four suites |
| Unused ticker-image requests | 38 → 0 |
| Median time to first runner (local) | 255 ms → 206 ms (~19% faster) |
| Animation regression comparison | 72 pixel-identical screenshots |

These are Kiro-reported local test results. Audio and API failure scenarios used simulated responses; real-device audio and production API behavior were not covered by those automated tests.

The workflow artifacts are included in [`.kiro/`](.kiro/).

## ⚠️ Limitations

- Market data is based on the Alpaca IEX feed rather than consolidated exchange data.
- Data availability and observation timestamps may vary between stocks.
- Live Market uses periodic polling rather than tick-by-tick streaming.
- Live inspection history accumulates from observations retrieved during the current session.
- Infection, pursuit, and recovery are visual metaphors, not indicators of causal relationships between stocks.
- Audio availability depends on external hosting; playback may be limited by browser policies or hosting rate limits.
- The application is an experimental visualization, not a financial analysis or trading tool.

## 🔮 Future Improvements

- Expanded historical datasets and stock groups.
- Improved market data coverage and caching.
- More diverse character interactions and environmental events.
- Enhanced mobile responsiveness.
- Additional market scenarios and visualization modes.

## 👥 Team

| **Member** | **Role**                                       |
| ---------- | ---------------------------------------------- |
| Somin Lee  | Project Lead, Planning, Frontend & Integration |
| Jisu Han   | Backend, Data Processing & Deployment          |
| Hyunju Oh  | Visual Design & Character Assets               |

## 📜 Third-Party Assets

### Departure Mono

- Designer: Helena Zhang
- License: SIL Open Font License 1.1
- Website: [https://departuremono.com/](https://departuremono.com/)

The font is distributed with its original license in `assets/fonts/`.

### Market Data

Market data is provided through the Alpaca Market Data API.

- [https://alpaca.markets/](https://alpaca.markets/)

### Music Credits

Background music sourced from Pixabay:

- [Quirky Children Music](https://pixabay.com/music/349960/) — Peaceful
- [Quirky](https://pixabay.com/music/115451/) — Calm
- [Halloween Quirky](https://pixabay.com/music/348136/) — Warning
- [Quirky Halloween](https://pixabay.com/music/348403/) — Danger
- [Adventures of a Rag Doll in the Afterlife](https://pixabay.com/music/295292/) — Witching Day

All music is used under the [Pixabay Content License](https://pixabay.com/service/license-summary/).

Third-party audio assets are excluded from this project's MIT License and remain subject to their respective original licenses.

## 📄 License

See [LICENSE](https://github.com/02som/Spooky-Festival/blob/main/LICENSE) for the project license.

Third-party assets remain subject to their respective licenses.
