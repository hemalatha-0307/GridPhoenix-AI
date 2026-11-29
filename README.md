# ⚡ GridPhoenix AI

**After a blackout, the order you switch things back on decides whether the grid recovers or trips again. GridPhoenix picks that order with a knowledge graph.**

![Next.js](https://img.shields.io/badge/Next.js-000000?logo=nextdotjs&logoColor=white) ![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white) ![Leaflet](https://img.shields.io/badge/Leaflet-199900?logo=leaflet&logoColor=white) ![Neo4j](https://img.shields.io/badge/Neo4j-4581C3?logo=neo4j&logoColor=white) ![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white) ![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white) ![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white) ![Socket.io](https://img.shields.io/badge/Socket.io-010101?logo=socketdotio&logoColor=white) ![Python](https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white) ![TensorFlow](https://img.shields.io/badge/TensorFlow-FF6F00?logo=tensorflow&logoColor=white) ![scikit-learn](https://img.shields.io/badge/scikit--learn-F7931E?logo=scikitlearn&logoColor=white)

🥈 **2nd place, Energize 2026 Technical Hackathon.** Black-start strategy for battery energy storage systems (BESS).

🔗 **[Read the Energize 2026 post on LinkedIn](https://www.linkedin.com/feed/update/urn:li:activity:7461131281490321408/)**

---

## 📖 Overview

When a power plant shuts down completely, it cannot restart itself: it needs outside power first. This is called a **black start**, and battery energy storage (BESS) is increasingly used to provide it. The hard part is the switching order. Energize the wrong substation or an overloaded transformer first, and a surge trips the network again, while hospitals and water systems wait in the dark.

GridPhoenix models a recovery zone as a **graph**: batteries, power plants, substations, transformers, hospitals, water systems, control rooms and homes, linked by the lines between them. It searches that graph for every viable restoration path, scores each one on surge risk, voltage drop, load stress and hospital protection, and recommends the safest corridor with the reasons behind it.

## ⚡ At a Glance

| | What it does | Why it matters |
|---|---|---|
| 🕸️ | **The grid as a Neo4j graph.** Every asset is a `GridNode`, every line a `CONNECTED_TO` edge with tier, length and health. | Restoration is a path problem, and a graph answers path questions directly. |
| 🧭 | **Restoration path search.** Cypher finds every route of up to 6 hops from the battery to the power plant through substations and transformers, with no node visited twice. | Operators see all real options, not just the first one that comes to mind. |
| 🎯 | **Route scoring.** Each path is scored on surge probability, voltage drop, transformer load, frequency deviation, backup redundancy and hospital protection. | The recommendation comes with the reasons: hospital backup preserved, fallback available. |
| 🏥 | **Priority restoration queue.** Power plant, then hospital, water system, control room and residential backup. | Life-critical loads come back first. |
| 📈 | **Demand forecasting.** An LSTM model per location type, with Random Forest and Linear Regression fallbacks. | Knowing the coming load prevents overloading a freshly energized transformer. |
| 🤖 | **Reinforcement learning allocation.** A Deep Q-Network with experience replay learns how to split limited battery power across locations. | Battery capacity during a black start is scarce, so every kW has to go where it matters most. |

The Command Center and Grid Topology pages run on the graph and route-scoring engine. The Power Intelligence dashboard runs on a simulated live feed, and the forecasting and reinforcement learning models run as separate Python services behind the Express API.

## 📸 Screenshots

<p align="center"><b>Command Center: the chosen restoration path and why it was picked</b><br/><img src="docs/screenshots/1_command_center.jpg" alt="Command Center" width="100%"/></p>

| Grid Topology | Power Intelligence |
|---|---|
| ![Grid Topology map with restoration paths](docs/screenshots/2_grid_topology.jpg) | ![Power Intelligence dashboard with BESS state and demand forecast](docs/screenshots/3_power_intelligence.jpg) |

## 🏗️ Architecture

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Inter, Arial, sans-serif","fontSize":"18px","primaryTextColor":"#0f172a","lineColor":"#9ca3af","edgeLabelBackground":"#ffffff"},"flowchart":{"curve":"basis","nodeSpacing":18,"rankSpacing":38,"padding":10,"diagramPadding":4,"subGraphTitleMargin":{"top":6,"bottom":8}}}}%%
flowchart LR
    subgraph USERS["#nbsp;#nbsp;#nbsp;👥 Users#nbsp;#nbsp;#nbsp;"]
        direction TB
        U1["👷 Grid<br/>Operator"]:::user
    end

    subgraph FE["#nbsp;#nbsp;#nbsp;💻 Next.js Frontend#nbsp;#nbsp;#nbsp;"]
        direction TB
        F1["🎛️ Command<br/>Center"]:::fe
        F2["🗺️ Grid Topology<br/>Map"]:::fe
        F3["🔋 Power Intelligence<br/>simulated live feed"]:::fe
    end

    subgraph BE["#nbsp;#nbsp;#nbsp;⚙️ Services#nbsp;#nbsp;#nbsp;"]
        direction TB
        B1["/api/grid-topology<br/>path search + scoring"]:::be
        B5["/api/power-intelligence<br/>/health"]:::be
        B2["Express API<br/>+ Socket.io"]:::be
        B3["🐍 ML Service<br/>LSTM forecast"]:::py
        B4["🐍 RL Service<br/>Deep Q-Network"]:::py
    end

    subgraph DB["#nbsp;#nbsp;#nbsp;🗄️ Data#nbsp;#nbsp;#nbsp;"]
        direction TB
        D1[("Neo4j<br/>grid graph")]:::db
        D2[("Recovery zone<br/>topology")]:::db
        D3[("MongoDB")]:::db
    end

    U1 --> F1
    U1 --> F2
    U1 --> F3
    F1 --> B1
    F2 --> B1
    B5 --> B2
    B2 --> B3
    B2 --> B4
    B1 --> D1
    B1 --> D2
    B2 --> D3

    classDef user fill:#ffffff,stroke:#c084fc,stroke-width:2.2px,color:#581c87,rx:16,ry:16
    classDef fe fill:#ffffff,stroke:#60a5fa,stroke-width:2.2px,color:#1e3a8a,rx:16,ry:16
    classDef be fill:#ffffff,stroke:#34d399,stroke-width:2.2px,color:#064e3b,rx:16,ry:16
    classDef py fill:#ffffff,stroke:#34d399,stroke-width:2px,stroke-dasharray:6 4,color:#065f46,rx:16,ry:16
    classDef db fill:#ffffff,stroke:#fbbf24,stroke-width:2.2px,color:#78350f
    style USERS fill:#f3e8ff,stroke:#e9d5ff,stroke-width:1px,rx:20,ry:20
    style FE fill:#dbeafe,stroke:#bfdbfe,stroke-width:1px,rx:20,ry:20
    style BE fill:#d1fae5,stroke:#a7f3d0,stroke-width:1px,rx:20,ry:20
    style DB fill:#fef3c7,stroke:#fde68a,stroke-width:1px,rx:20,ry:20
    linkStyle 0,1,2 stroke:#c084fc,stroke-width:2.2px
    linkStyle 3,4,5 stroke:#60a5fa,stroke-width:2.2px
    linkStyle 6,7 stroke:#34d399,stroke-width:2.2px
    linkStyle 8,9,10 stroke:#fbbf24,stroke-width:2.2px
```

## 🔌 API

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/grid-topology` | Full topology snapshot: nodes, edges, scored restoration routes |
| `POST` | `/api/grid-topology/sync` | Push the current topology into Neo4j |
| `POST` | `/api/grid-topology/assets` | Add a new asset (substation, transformer, house…) to the zone |
| `GET` | `/api/power-intelligence/health` | Status of the Express, ML and RL services |

## 🚀 Run It Locally

**Requirements:** Node 18+. Python 3.10+ and MongoDB only for the optional AI services.

```bash
npm install
cp .env.example .env.local     # optional: add your Neo4j credentials
npm run dev                    # http://localhost:3000
```

Neo4j is optional. Without credentials, GridPhoenix runs the same path search locally on the bundled recovery-zone data.

**Optional AI services** (each in its own terminal):

```bash
# Express API + Socket.io  (port 5000)
cd services/power-intelligence-backend
npm install
cp .env.example .env
npm start

# Demand forecasting  (port 8000)
cd services/python-ai/ml-service
pip install -r requirements.txt
python app.py

# Reinforcement learning  (port 8001)
cd services/python-ai/rl-service
pip install -r requirements.txt
python app.py
```

## 📁 Project Structure

```
app/                         Next.js pages and API routes
components/                  Command Center, map, Power Intelligence UI
lib/topology/                Graph model, Neo4j queries, route scoring
data/topology/               Recovery zone dataset
services/
  power-intelligence-backend/  Express API, Socket.io, simulation engine
  python-ai/ml-service/        LSTM demand forecasting
  python-ai/rl-service/        Deep Q-Network power allocation
```

---

## 👩‍💻 Author
**Hemalatha M**  
*I build AI that people rely on, and the systems that keep it honest.*

[GitHub](https://github.com/hemalatha-0307) · [LinkedIn](https://www.linkedin.com/in/hemalatha-m07)
