/**
 * GOOGLE APPS SCRIPT BACKEND
 * Probability Distribution Self-Evaluation System
 * 
 * Instructions:
 * 1. Go to https://script.google.com
 * 2. Create a new project.
 * 3. Delete any existing code in Code.gs and paste this code.
 * 4. Click Save.
 * 5. Click "Deploy" > "New deployment".
 * 6. Select type "Web app".
 * 7. Set:
 *    - Execute as: Me (your-email@gmail.com)
 *    - Who has access: Anyone
 * 8. Click Deploy. Copy the Web app URL.
 * 9. Paste the Web app URL in app.js (DEFAULT_APPS_SCRIPT_URL) or in the dashboard configuration.
 */

const SPREADSHEET_ID = "1ZxGuYJQT9GdMDboq8de8y2p3uWe8l2Dknc9kON5Tubs";

/**
 * Handle GET requests (Dashboard data retrieval)
 */
function doGet(e) {
  const action = e.parameter.action;
  
  if (action === "getDashboardData") {
    return handleGetDashboardData();
  }
  
  return ContentService.createTextOutput(JSON.stringify({ error: "Invalid action" }))
                       .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Handle POST requests (Submit examination results)
 */
function doPost(e) {
  try {
    const postData = JSON.parse(e.postData.contents);
    const action = postData.action;
    
    if (action === "submitExam") {
      return handleSubmitExam(postData);
    }
    
    return ContentService.createTextOutput(JSON.stringify({ error: "Invalid action" }))
                         .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ error: err.toString() }))
                         .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Open the specific spreadsheet by ID and set up worksheets if not present
 */
function getSpreadsheet() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  
  // Set up worksheets if they don't exist
  let resultsSheet = ss.getSheetByName("Student Results");
  if (!resultsSheet) {
    resultsSheet = ss.insertSheet("Student Results");
    resultsSheet.appendRow([
      "Date", "Time", "Register Number", "Student Name", "Mode", 
      "Question IDs", "Binomial Marks", "Poisson Marks", "Geometric Marks", 
      "Total Marks", "Percentage", "Grade", "Time Taken"
    ]);
  }
  
  let responsesSheet = ss.getSheetByName("Student Responses");
  if (!responsesSheet) {
    responsesSheet = ss.insertSheet("Student Responses");
    responsesSheet.appendRow([
      "Register Number", "Question ID", "Distribution Selected", "Parameters Entered", 
      "Probability Expression Selected", "Final Answer Entered", "Correct Answer", 
      "Marks Awarded", "Time Spent"
    ]);
  }
  
  // Remove default sheet if present and we created new ones
  const defaultSheet = ss.getSheetByName("Sheet1");
  if (defaultSheet && (resultsSheet || responsesSheet)) {
    try {
      ss.deleteSheet(defaultSheet);
    } catch(e) {
      // Ignored if it's the only sheet (which shouldn't happen as we insert first)
    }
  }
  
  return ss;
}

/**
 * Handle Exam submission logic
 */
function handleSubmitExam(data) {
  const ss = getSpreadsheet();
  const resultsSheet = ss.getSheetByName("Student Results");
  const responsesSheet = ss.getSheetByName("Student Responses");
  
  // Append to Student Results Sheet
  resultsSheet.appendRow([
    data.date,
    data.time,
    data.registerNumber,
    data.studentName,
    data.mode,
    data.questionIds,
    data.binomialMarks,
    data.poissonMarks,
    data.geometricMarks,
    data.totalMarks,
    data.percentage,
    data.grade,
    data.timeTaken
  ]);
  
  // Append all individual student question responses
  const responses = data.responses;
  if (responses && responses.length > 0) {
    responses.forEach(function(r) {
      responsesSheet.appendRow([
        r.registerNumber,
        r.questionId,
        r.distributionSelected,
        r.parametersEntered,
        r.probabilityExpressionSelected,
        r.finalAnswerEntered,
        r.correctAnswer,
        r.marksAwarded,
        r.timeSpent
      ]);
    });
  }
  
  return ContentService.createTextOutput(JSON.stringify({ 
    success: true, 
    spreadsheetUrl: ss.getUrl() 
  })).setMimeType(ContentService.MimeType.JSON);
}

/**
 * Fetch results and responses for compiling dashboard analytics
 */
function handleGetDashboardData() {
  const ss = getSpreadsheet();
  const resultsSheet = ss.getSheetByName("Student Results");
  const responsesSheet = ss.getSheetByName("Student Responses");
  
  // Fetch overall results rows
  const resultsRange = resultsSheet.getDataRange();
  const resultsValues = resultsRange.getValues();
  
  const records = [];
  let totalStudents = 0;
  let highestScore = 0;
  let lowestScore = 40;
  let totalScoreSum = 0;
  
  let binSum = 0, binCount = 0;
  let poiSum = 0, poiCount = 0;
  let geoSum = 0, geoCount = 0;
  
  // Skip header row
  for (let i = 1; i < resultsValues.length; i++) {
    const row = resultsValues[i];
    const rec = {
      date: row[0],
      time: row[1],
      registerNumber: row[2],
      studentName: row[3],
      mode: row[4],
      questionIds: row[5],
      binomialMarks: parseFloat(row[6]) || 0,
      poissonMarks: parseFloat(row[7]) || 0,
      geometricMarks: parseFloat(row[8]) || 0,
      totalMarks: parseFloat(row[9]) || 0,
      percentage: row[10],
      grade: row[11],
      timeTaken: row[12]
    };
    
    records.push(rec);
    totalStudents++;
    
    if (rec.totalMarks > highestScore) highestScore = rec.totalMarks;
    if (rec.totalMarks < lowestScore) lowestScore = rec.totalMarks;
    totalScoreSum += rec.totalMarks;
    
    // Accumulate distribution sums for averages (max marks: Binomial=16, Poisson=12, Geometric=12)
    binSum += rec.binomialMarks;
    binCount += 16;
    
    poiSum += rec.poissonMarks;
    poiCount += 12;
    
    geoSum += rec.geometricMarks;
    geoCount += 12;
  }
  
  if (totalStudents === 0) {
    lowestScore = 0;
  }
  
  // Average calculation
  const averagePercentage = totalStudents > 0 ? ((totalScoreSum / (totalStudents * 40)) * 100) : 0;
  const binomialAvgPct = binCount > 0 ? ((binSum / binCount) * 100) : 0;
  const poissonAvgPct = poiCount > 0 ? ((poiSum / poiCount) * 100) : 0;
  const geometricAvgPct = geoCount > 0 ? ((geoSum / geoCount) * 100) : 0;
  
  // Fetch responses to compile question trouble indices (troublesome questions)
  const responsesRange = responsesSheet.getDataRange();
  const responsesValues = responsesRange.getValues();
  
  const questionMap = {}; // { qid: { total: 0, failed: 0, dist: "" } }
  
  for (let i = 1; i < responsesValues.length; i++) {
    const row = responsesValues[i];
    const qid = row[1];
    const marks = parseFloat(row[7]) || 0;
    
    if (!questionMap[qid]) {
      // Determine distribution type from prefix
      let dist = "Binomial";
      if (qid.startsWith("P")) dist = "Poisson";
      else if (qid.startsWith("G")) dist = "Geometric";
      
      questionMap[qid] = { total: 0, failed: 0, dist: dist };
    }
    
    questionMap[qid].total++;
    // If student scored less than full marks (4/4) on this question
    if (marks < 4) {
      questionMap[qid].failed++;
    }
  }
  
  const questionTrouble = [];
  for (const qid in questionMap) {
    const q = questionMap[qid];
    const failRate = (q.failed / q.total) * 100;
    questionTrouble.push({
      questionId: qid,
      distribution: q.dist,
      failRate: failRate
    });
  }
  
  // Sort by failure rate descending, take top 8
  questionTrouble.sort(function(a, b) { return b.failRate - a.failRate; });
  const topTroubleQuestions = questionTrouble.slice(0, 8);
  
  const analytics = {
    totalStudents: totalStudents,
    highestScore: highestScore,
    lowestScore: lowestScore,
    averagePercentage: averagePercentage,
    binomialAvgPct: binomialAvgPct,
    poissonAvgPct: poissonAvgPct,
    geometricAvgPct: geometricAvgPct,
    questionTrouble: topTroubleQuestions
  };
  
  const responseData = {
    spreadsheetUrl: ss.getUrl(),
    records: records,
    analytics: analytics
  };
  
  // Output JSON response with CORS headers
  return ContentService.createTextOutput(JSON.stringify(responseData))
                       .setMimeType(ContentService.MimeType.JSON);
}
