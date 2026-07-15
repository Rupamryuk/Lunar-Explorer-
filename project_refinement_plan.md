# Refinement & Alignment Plan: Lunar South Polar Mission Planner (PS-08)

This document contains a comprehensive analysis of the project's source materials—**`PROBLEM STATEMENT 8.pdf`**, **`problem statement 8 proper.pdf`**, and **`[Pub] ISRO BAH 2026 _ Idea Submission Template.pptx.pdf`**—and lists the exact requirements, what needs to be kept, removed, added, and polished to make this a winning hackathon project for **Team "The Uchihas"**.

---

## 1. Analysis of Source Documents & Requirements
The problem statement **PS-08** specifically targets the **Detection and Characterization of Subsurface Ice in Lunar South Polar Regions using Chandrayaan-2 Radar (DFSAR) and Imagery (OHRC) for Landing Site and Rover Traverse Planning**.

### 📋 Core Deliverables Asked in the PDFs:
1. **Subsurface Ice Detection**: Map high-probability subsurface ice regions inside Permanently Shadowed Regions (PSRs) and "doubly shadowed craters" (e.g., Shackleton, Faustini).
2. **DFSAR Radar Criteria**: Use refined polarimetric signatures: Circular Polarization Ratio (**CPR > 1.0**) and Degree of Polarization (**DOP < 0.13**).
3. **Terrain Safety Assessment**: Evaluate slope, boulder distribution, and surface roughness (using OHRC/DEM data).
4. **Landing Site Recommendation**: Identify and recommend scientifically viable and safe landing locations (low slope, close to ice targets).
5. **Rover Traverse Planning**: Design an optimal and safe rover traverse path from the landing site to the target crater, considering terrain hazards and solar power constraints.
6. **Volumetric Subsurface Ice Estimation**: Estimate ice concentration and volume within the top ~5 meters of lunar regolith using dielectric/backscatter assumptions.
7. **Interactive GIS/Mission Planning Dashboard**: A 4-panel dashboard layout (explicitly wireframed on Slide 6 of the PPTX template).

### 🔍 Slide 4 Features Listed:
- *Detection of subsurface ice using DFSAR radar analysis* (Implemented)
- *Identification of Permanently Shadowed Regions (PSRs)* (Implemented)
- *Detection of Doubly Shadowed Craters* (Implemented)
- *Radar parameter analysis (CPR & DOP)* (Implemented)
- *Terrain safety assessment (Slope & Roughness)* (Implemented)
- *Landing site recommendation* (Implemented)
- *AI-assisted rover path planning* (Implemented)
- *Ice concentration & volume estimation (Top 5 meters)* (Implemented)
- *Interactive GIS visualization* (Implemented in 2D & 3D)
- **Scientific Report Generation** (❌ MISSING in current dashboard)
- **Boulder Distribution / Hazard overlay** (❌ MISSING in current dashboard)

---

## 2. Unrelated Content to Remove
The current dashboard contains several tabs representing **other problem statements** from the Bhartiya Antariksh Hackathon 2026:
- **PS-15 (Solar Flare Forecast)**: Aditya-L1 spectrometer nowcasting.
- **PS-02 (Cloud Reconstruction)**: LISS-IV cloud removal using GANs.
- **PS-07 (Exoplanet Detector)**: Stellar light curve detrending.

### ⚠️ Why these should be removed:
- **Hackathon Alignment**: Your team (*The Uchihas*, led by Rupam Majumder) is competing specifically for **PS-08**. Showing other templates makes the dashboard look like a generic boilerplate rather than a bespoke, custom-engineered platform.
- **Cognitive Load**: Judges want to see deep, specific technical details on PS-08. Unrelated tabs distract from your core AI routing and radar classification algorithms.

---

## 3. Recommended Refinements & Additions

### 🧱 Architecture / Layout Refinement:
- **Remove Sidebar Navigation**: Replace the multi-tab navigation with a custom sidebar dedicated to **Mission Controls, Target Parameters, and Reports**.
- **Header Branding**: Brand the top header with **"Bhartiya Antariksh Hackathon 2026"**, your team name **"The Uchihas"**, and Leader **"Rupam Majumder"**.
- **Interactive Layers Control**: Bring the layer controls (DEM, CPR, DOP, PSR, Safety) into a dedicated card on the sidebar, freeing up header space.

### ➕ Key Features to Add:
1. **Boulder Distribution / Hazards Layer**: 
   - Add a "Boulder Density" visualization toggle. Boulders are a key landing hazard highlighted in the PDF.
   - We will generate a simulated hazard overlay representing boulder fields on the map.
2. **Scientific PDF Report Generator**:
   - Add an **"Export Mission Report"** button. 
   - This will generate a clean, download-ready summary of the current session: selected landing site coordinates, estimated ice volume, route length, telemetry log, and terrain risk.
3. **Subsurface Core Material Breakdown**:
   - Show a visual pie-chart or breakdown of the soil profile (e.g., Ice % vs. Regolith % vs. Rock %) at the selected coordinates to meet the "characterize regolith" objective.

---

## 4. Proposed Action Plan

### Phase 1: Clean Up & Redesign
- Remove the navigation panel.
- Restructure the UI to fit a unified **100vh space console** focusing solely on PS-08.
- Put team metadata (*The Uchihas*, *Rupam Majumder*, *ICFAI University Tripura*) in a professional header badge.

### Phase 2: Add Missing Features
- Implement **Boulder Density Overlay** on the 2D canvas and 3D terrain.
- Build the **Scientific Report Exporter** (client-side text/PDF download).
- Refine the telemetry panel with detailed slope, route safety profiles, and dielectric constants.

### Phase 3: Polish Visuals
- Add subtle grid scan lines and UI sound effect prompts (optional/toggleable) for a true "command center" feel.
- Ensure the 3D terrain is fully responsive within the new layout.
