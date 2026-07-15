# Bhartiya Antariksh Mission: Lunar South Polar Mission Planner (PS-08)

An interactive Command Console for the **Detection and Characterization of Subsurface Ice in Lunar South Polar Regions** using Chandrayaan-2 Radar (DFSAR) and Imagery (OHRC) data for Landing Site and Rover Traverse Planning.

Designed and developed by **Team "The Uchihas"** (Led by Rupam Majumder) for the **Bhartiya Antariksh Hackathon 2026**.

---

## 🌌 Project Overview
The Lunar South Polar region is of critical interest for upcoming lunar missions due to the potential presence of water ice inside Permanently Shadowed Regions (PSRs). However, navigating and landing in these regions presents massive challenges: extreme cold, complete darkness in craters, steep slopes, high surface roughness, and boulder fields.

This project delivers a state-of-the-art **Interactive Mission Control Dashboard** that integrates radar parameters, optical imagery, terrain datasets, and machine learning to:
1. **Detect Subsurface Water Ice** within the top 5 meters of lunar regolith using polarimetric radar signatures.
2. **Evaluate Landing Site Safety** using multi-criteria risk index analysis (Slope, Roughness, Elevation).
3. **Plan Optimal Rover Traverses** that balance hazard avoidance, power constraints, and proximity to scientific targets.
4. **Visualize Terrain in 3D** dynamically using WebGL.

---

## 🛠️ Tech Stack
- **Frontend Core**: Vanilla HTML5, CSS3 (Custom Dark Space Console theme), ES6+ JavaScript.
- **3D Graphics Engine**: [Three.js](https://threejs.org/) + OrbitControls (interactive 3D mesh rendering of heightmap DEMs).
- **Data Visualization**: [Chart.js](https://www.chartjs.org/) (real-time telemetry and soil profiling charts).
- **Machine Learning Core**: 
  - **Python** (Scikit-Learn) for generating synthetic radar-terrain datasets and training a decision tree model.
  - **Custom Transpiler** that exports the Python Decision Tree rules directly into a high-performance, lightweight **Vanilla JavaScript Classifier** running entirely client-side.
- **Hosting / Server**: Python HTTP server for local serving.

---

## ⚙️ System Architecture & Core Modules

### 1. 2D GIS Interactive Map Layer (Panel 1)
Allows mission planners to toggle overlays on a simulated lunar grid covering Shackleton and Faustini craters:
- **Elevation Map (DEM)**: Digital elevation representation.
- **DFSAR CPR (Circular Polarization Ratio)**: Highlight signatures with CPR > 1.0 (typical indicator of subsurface ice or rocky ejecta).
- **DFSAR DOP (Degree of Polarization)**: DOP values < 0.13 used to distinguish subsurface ice from surface roughness.
- **Shadowed Regions (PSR)**: Maps zones never reached by direct sunlight.
- **Landing Site Safety**: Visualizes areas with < 10° slope as green/safe.
- **Boulder / Hazard Density**: Visualizes ejecta blankets and boulder hazard risks around crater rims.

### 2. 3D WebGL Terrain Renderer (Panel 1 Toggle)
Dynamically maps the 2D heightmap arrays to a 3D vertex mesh using Three.js. Users can pan, rotate, and zoom to inspect crater slopes, rims, and floors before planning lander descents.

### 3. Subsurface Soil Profiling & ML Classifier Engine (Panel 2)
When clicking anywhere on the map:
- **Core Extraction**: Simulates a 0-to-5 meter core drill showing soil stratification (e.g. ice lenses, rocky regolith, fine dust).
- **Decision Tree Evaluator**: Runs the client-side JavaScript Decision Tree on the location's attributes (`cpr`, `dop`, `slope`, `roughness`) to predict probability outcomes for **Water Ice**, **Dry Regolith**, and **Rocky Terrain**.

### 4. Multi-Criteria Landing Suitability Index (Panel 3)
Calculates a safety score (0-100) based on weighted parameters:
- **Slope (40% Weight)**: High slope (>15°) severely degrades the score.
- **Surface Roughness (30% Weight)**: Roughness (>0.5) reduces lander stability.
- **Elevation/Depth (20% Weight)**: Deep craters are harder to communicate with, making flatter high-altitude rims or safe floors more suitable.
- **Boulder Density (10% Weight)**: High boulder presence creates tip-over hazards.

### 5. AI-Assisted Rover Traverse Pathfinder (Panel 4)
Using an A* pathfinding algorithm adapted for lunar traversal, the system calculates the safest and most efficient path from the chosen landing site to the science target:
- Avoids extreme slopes (>15°) and hazardous boulder fields.
- Logs telemetry points, estimated travel duration, and slope profiles along the route.
- Animates the rover's traversal on the map in real-time.

---

## 📁 Repository Structure
```
Bhartiya Ankarishk Mission/
│
├── dashboard/                     # Web Dashboard Assets
│   ├── index.html                 # Main interface structure
│   ├── styles.css                 # Custom glassmorphic space console stylesheet
│   ├── app.js                     # Core application state router
│   ├── lunar_planner.js           # Map, pathfinder, 3D engine, and landing score logic
│   ├── isro.png                   # Brand asset
│   ├── solar_forecast.js          # (Archived/Supplementary) Solar monitoring logic
│   ├── exoplanet_detector.js      # (Archived/Supplementary) Light-curve logic
│   └── cloud_reconstruction.js    # (Archived/Supplementary) Cloud-removal viewer
│
├── ml/                            # Machine Learning Engine
│   ├── train_classifier.py        # Python script to train Scikit-Learn tree
│   ├── js_model.txt               # Transpiled JavaScript rules output
│   └── requirements.txt           # Python dependencies
│
├── README.md                      # Project Documentation
├── challenge-8-flow-diagram.webp  # Visual architectural roadmap
└── project_refinement_plan.md     # Hackathon alignment roadmap
```

---

## 🚀 How to Run Locally

### Prerequisites
Make sure you have Python installed on your system.

### Running the Web Server
1. Open your terminal in the root directory.
2. Launch the python http server:
   ```bash
   python -m http.server 8000 --directory dashboard
   ```
3. Open your browser and navigate to:
   ```
   http://localhost:8000
   ```

### Training the ML Model (Optional)
If you want to modify the decision tree classifier rules:
1. Navigate to the `ml` folder.
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Run the script:
   ```bash
   python train_classifier.py
   ```
4. Copy the rules from `js_model.txt` into the `predictML` method inside `dashboard/lunar_planner.js`.

---

## 🛰️ Hackathon Submission Details
- **Competition**: Bhartiya Antariksh Hackathon 2026
- **Problem Statement**: PS-08
- **Team**: The Uchihas
- **Leader**: Rupam Majumder
- **Institution**: ICFAI University Tripura
