# NST Estimate Management System

This document serves as a summary of the development and state of the **NST Estimate Manager** application.

## 🛠 Project Overview
A high-performance, standalone Windows desktop application designed for **Nagarajan Agencies** to manage customer estimates, product catalogs, and professional printing.

### 🚀 Tech Stack
- **Framework**: Electron + React + Vite
- **Styling**: Vanilla CSS (Custom Business Theme)
- **Database**: Dexie.js (IndexedDB for local persistence)
- **Icons**: Lucide-React
- **Printing**: Custom A6 (1/4 A4) layout logic

## ✨ Key Features
1. **Premium Dashboard**: Real-time sales trends, top materials, and quick action shortcuts.
2. **Product Catalog**: Manage products with variations (e.g., 8mm, 10mm steel) and stock tracking.
3. **Estimate Builder**: Rapid estimate generation with automated GST calculations and "Save as Draft" capability.
4. **Professional A6 Printing**: Strictly enforced 1/4 A4 layout optimized for Nagarajan Agencies' branding.
5. **Security**: PIN-protected entry (Password: `4466`) and single-instance application lock.
6. **Local Storage**: Operates entirely offline with all data stored securely on the user's machine.

## 📝 Recent Refinements
- **Print Layout**: Finalized a strictly Black & White theme with an enlarged logo (32mm) and unified header bar.
- **Reliability**: Added `window.print()` fallbacks and improved PDF download error handling.
- **UI/UX**: Refined the Light Mode to a professional Blue-Grey palette and fixed stat-card overflows.
- **Git Integration**: Codebase successfully initialized and pushed to GitHub.

## 📂 File Structure
- `src/pages/`: Modular React components for each business section.
- `src/db/`: Database schema and Dexie initialization.
- `src/index.css`: Central design system and print media queries.
- `electron/`: Main process and preload scripts for system-level interactions.

---
*Created by Antigravity AI Coding Assistant*
