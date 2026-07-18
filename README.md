# Probability Distribution Self-Evaluation Examination System

A web-based self-evaluation examination application for Probability Distributions. Designed for the Department of Computer Science and Engineering, this system automatically evaluates student results in real-time and logs the performance analytics into a Google Spreadsheet.

---

## 🚀 Technology Stack

- **Frontend**: HTML5, CSS3 (Vanilla CSS, custom design system), Javascript (Vanilla ES6)
- **Backend Service**: Google Apps Script
- **Database Storage**: Google Sheets
- **Icons**: FontAwesome v6

---

## 🛠️ Step-by-Step Backend Deployment Guide

To use this application in production with Google Sheets logging and the Faculty Dashboard, you must set up the Google Apps Script backend:

### Step 1: Open Google Sheets
1. The Apps Script backend is pre-configured to bind directly to your specific spreadsheet:
   [Quiz Exam](https://docs.google.com/spreadsheets/d/1ZxGuYJQT9GdMDboq8de8y2p3uWe8l2Dknc9kON5Tubs/edit)
2. When you run the Apps Script under your account **arulfreedav@gmail.com**, it will automatically verify, create, and configure the necessary worksheets (`Student Results` and `Student Responses`) directly inside this spreadsheet if they are not already present. You do not need to create them manually.

### Step 2: Open Google Apps Script Editor
1. Go to [Google Apps Script Home](https://script.google.com).
2. Click **New Project** in the top left.
3. Name your project (e.g., `Probability Distribution Examination API`).

### Step 3: Paste the Script Code
1. Open the file [google-apps-script.js](file:///c:/quiz/google-apps-script.js) from the workspace.
2. Copy the entire contents of `google-apps-script.js`.
3. In the Apps Script project editor, select the default code block in `Code.gs` and replace it entirely with the copied script.
4. Click the **Save** (diskette) icon at the top of the editor.

### Step 4: Deploy as a Web App
1. Click the **Deploy** button in the top right menu and select **New deployment**.
2. Click the gear icon next to "Select type" and choose **Web app**.
3. Configure the deployment details exactly as follows:
   - **Description**: `Probability Exam System API`
   - **Execute as**: **Me (arulfreedav@gmail.com)** *(This is critical so the script can access your Drive and write to the sheet)*
   - **Who has access**: **Anyone** *(This allows the frontend client to securely post candidate responses without needing login)*
4. Click **Deploy**.
5. You may be prompted to "Authorize Access". Click **Authorize Access**, select your Google account, click **Advanced** (if a warning appears), and click **Go to Untitled Project (unsafe)**, then click **Allow**.
6. Copy the **Web App URL** provided under the deployment success screen (it starts with `https://script.google.com/macros/s/.../exec`).

### Step 5: Link Frontend to Web App
1. Open [app.js](file:///c:/quiz/app.js) in the workspace.
2. At the top of the file, find the line:
   ```javascript
   const DEFAULT_APPS_SCRIPT_URL = "YOUR_DEPLOYED_URL_HERE";
   ```
3. Replace the placeholder URL with your copied **Web App URL**.
4. Alternatively, you can run the system and configure the URL directly from the **Faculty Dashboard Portal** in the app.

---

## 🖥️ Running the Application Locally

Since the frontend is built with vanilla HTML, CSS, and JS, you can run it directly:

1. Double-click [index.html](file:///c:/quiz/index.html) to open it in a browser, or run a simple local server using Python or Node:
   ```bash
   # Using Python (standard)
   python -m http.server 8000
   
   # Or using Node (if installed)
   npx -y http-server -p 8000
   ```
2. Navigate to `http://localhost:8000` in your web browser.

---

## 🔑 Faculty Dashboard Access

- **Dashboard Portal Link**: Available on the footer of the Home Page.
- **Default Authentication Passcode**: `facultyCS2026`
- **Dashboard Features**:
  - Aggregated performance summaries (Highest, Lowest, Average, Candidates Count).
  - Average percentage ratings for Binomial, Poisson, and Geometric questions.
  - Individual student response breakdown tables with a real-time query search filter (Search by Reg No or Student Name).
  - Direct link to open the active Google Sheet spreadsheet.
  - Client-side download button to export results directly to a Microsoft Excel-compatible CSV file.

---

## 🗃️ Editing the Question Bank (`questions.json`)

To add, edit, or remove questions, edit the file [questions.json](file:///c:/quiz/questions.json) directly. No code modifications are required in `app.js` or `index.html`.

Each question entry must adhere to the following schema structure:

```json
{
  "id": "B101",
  "distribution": "Binomial", // "Binomial", "Poisson", or "Geometric"
  "text": "A manufacturing machine has a 5% error rate...",
  "parameters": {
    "n": 10,
    "p": 0.05,
    "x": 2
  },
  "expression": "P(X=x)", // Options: "P(X=x)", "P(X<=x)", "P(X>=x)", "P(X<x)", "P(X>x)"
  "difficulty": "Easy", // "Easy" or "Medium"
  "category": "Machine Failure"
}
```
*Note: Make sure parameter keys match the distribution specifications:*
- Binomial parameters: `n`, `p`, `x`
- Poisson parameters: `lambda`, `x`
- Geometric parameters: `p`, `x`
