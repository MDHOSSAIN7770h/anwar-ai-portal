/**
 * ==============================================================================
 * ANWAR ENGLISH LEARNING HUB - GOOGLE APPS SCRIPT DATABASE ENGINE
 * ==============================================================================
 * Google Sheet URL: https://docs.google.com/spreadsheets/d/1cBkqMdVvyGnaVFkYviXEfOpaigavJ9Mjdwx84ho2ovE/edit?gid=0#gid=0
 * Spreadsheet ID : 1cBkqMdVvyGnaVFkYviXEfOpaigavJ9Mjdwx84ho2ovE
 *
 * HOW TO DEPLOY:
 * 1. Open your Google Sheet in Google Chrome.
 * 2. Click "Extensions" > "Apps Script".
 * 3. Replace all existing code in Code.gs with this entire file.
 * 4. Click the "Save" icon (Floppy disk).
 * 5. Run "setupSheets()" once to create and format the database tables.
 * 6. Click "Deploy" (top right) > "New deployment".
 * 7. Select type: "Web app".
 * 8. Set Description: "Anwar Portal Auth & Database API".
 * 9. Set "Execute as": "Me (your email)".
 * 10. Set "Who has access": "Anyone" (CRITICAL: this allows the web app to connect).
 * 11. Click "Deploy", authorize permissions, and COPY the Web App URL.
 * 12. Paste the Web App URL into your index.html (or the settings modal in the web app).
 * ==============================================================================
 */

const SPREADSHEET_ID = "1cBkqMdVvyGnaVFkYviXEfOpaigavJ9Mjdwx84ho2ovE";
const SHEET_SIGNUP = "Students_SignUp";
const SHEET_LOGINS = "Login_History";
const SHEET_PORTAL = "Portal_Registrations";

/**
 * Helper function to retrieve the target Spreadsheet instance safely.
 */
function getTargetSpreadsheet() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    return active;
  }
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

/**
 * Run this function once manually or let the script auto-run it.
 * It ensures both database tabs exist with formatted headers and frozen rows.
 */
function setupSheets() {
  const ss = getTargetSpreadsheet();

  // 1. Setup Students_SignUp Sheet
  let signupSheet = ss.getSheetByName(SHEET_SIGNUP);
  if (!signupSheet) {
    signupSheet = ss.insertSheet(SHEET_SIGNUP);
  }
  const signupHeaders = [
    "Timestamp",
    "Student ID",
    "Full Name",
    "Email Address",
    "WhatsApp Number",
    "Password",
    "Enrolled Course",
    "Fee (BDT)",
    "Registration Date",
    "Account Status"
  ];
  if (signupSheet.getLastRow() === 0) {
    signupSheet.appendRow(signupHeaders);
    formatHeaderRow(signupSheet, "#1E293B", "#FFFFFF");
  }

  // 2. Setup Login_History Sheet
  let loginSheet = ss.getSheetByName(SHEET_LOGINS);
  if (!loginSheet) {
    loginSheet = ss.insertSheet(SHEET_LOGINS);
  }
  const loginHeaders = [
    "Timestamp",
    "Student ID",
    "Email Address",
    "Login Status",
    "Device / User Agent",
    "Session Notes"
  ];
  if (loginSheet.getLastRow() === 0) {
    loginSheet.appendRow(loginHeaders);
    formatHeaderRow(loginSheet, "#312E81", "#FFFFFF");
  }

  // 3. Setup Portal_Registrations Sheet (ANWAR AI PORTAL)
  let portalSheet = ss.getSheetByName(SHEET_PORTAL);
  if (!portalSheet) {
    portalSheet = ss.insertSheet(SHEET_PORTAL);
  }
  const portalHeaders = ["ID", "Name", "Email", "Mobile", "Level", "Course", "Fee", "Paid", "Approved", "ApprovalStatus", "Date", "Remuneration", "Ebook", "VideoClassAllowed", "RenewedAt", "ValidityDays", "ExpiresAt"];
  if (portalSheet.getLastRow() === 0) {
    portalSheet.appendRow(portalHeaders);
    formatHeaderRow(portalSheet, "#0F172A", "#FFFFFF");
  }

  return "Sheets configured and formatted successfully!";
}

/**
 * Format headers with styling
 */
function formatHeaderRow(sheet, bgColor, textColor) {
  const headerRange = sheet.getRange(1, 1, 1, sheet.getLastColumn());
  headerRange.setFontWeight("bold");
  headerRange.setBackground(bgColor);
  headerRange.setFontColor(textColor);
  headerRange.setFontSize(10);
  headerRange.setHorizontalAlignment("center");
  sheet.setFrozenRows(1);
}

/**
 * Format date in Bangladesh Standard Time (BST, UTC+6) or user local time
 */
function getFormattedTimestamp() {
  try {
    const now = new Date();
    return Utilities.formatDate(now, "Asia/Dhaka", "yyyy-MM-dd HH:mm:ss");
  } catch (e) {
    return new Date().toISOString();
  }
}

/**
 * GET Request Handler - Health Check, System Status & ANWAR AI PORTAL Cloud List
 */
function doGet(e) {
  try {
    setupSheets();
    const ss = getTargetSpreadsheet();
    const action = ((e && e.parameter && e.parameter.action) || "").toLowerCase().trim();

    if (action === "portal_list") {
      let portalSheet = ss.getSheetByName(SHEET_PORTAL);
      if (!portalSheet) {
        portalSheet = ss.insertSheet(SHEET_PORTAL);
        portalSheet.appendRow(["ID", "Name", "Email", "Mobile", "Level", "Course", "Fee", "Paid", "Approved", "ApprovalStatus", "Date", "Remuneration", "Ebook", "VideoClassAllowed", "RenewedAt", "ValidityDays", "ExpiresAt"]);
      }
      const rows = portalSheet.getDataRange().getValues();
      const students = [];
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        if (!r[2] && !r[3]) continue;
        students.push({
          id: String(r[0] || ("STU-" + i)),
          name: String(r[1] || ""),
          email: String(r[2] || "").trim().toLowerCase(),
          mobile: String(r[3] || "").trim(),
          level: String(r[4] || ""),
          course: String(r[5] || "AI Automation Mastery (90 Days)"),
          fee: Number(r[6] || 21500),
          paid: Number(r[7] || 0),
          approved: String(r[8]).toLowerCase() === "true" || String(r[9]).toLowerCase() === "approved",
          approvalStatus: String(r[9] || "Pending"),
          date: String(r[10] || ""),
          remuneration: String(r[11] || "Pending Approval"),
          ebook: String(r[12] || "Locked"),
          videoClassAllowed: String(r[13]).toLowerCase() === "true",
          renewedAt: String(r[14] || "").trim().slice(0, 10),
          validityDays: Number(r[15] || 365),
          expiresAt: String(r[16] || "").trim().slice(0, 10)
        });
      }
      return createJsonResponse({ success: true, students: students.reverse() });
    }

    const signupSheet = ss.getSheetByName(SHEET_SIGNUP);
    const loginSheet = ss.getSheetByName(SHEET_LOGINS);

    const totalStudents = Math.max(0, signupSheet.getLastRow() - 1);
    const totalLogins = Math.max(0, loginSheet.getLastRow() - 1);

    return createJsonResponse({
      success: true,
      status: "ONLINE",
      service: "Anwar English Learning Hub - Google Sheet Database API",
      spreadsheetId: SPREADSHEET_ID,
      registeredStudents: totalStudents,
      totalLoginEvents: totalLogins,
      timestamp: getFormattedTimestamp()
    });
  } catch (err) {
    return createJsonResponse({
      success: false,
      error: err.toString()
    });
  }
}

/**
 * POST Request Handler - Handles Sign Up and Login Requests
 */
function doPost(e) {
  try {
    setupSheets();
    const ss = getTargetSpreadsheet();
    const signupSheet = ss.getSheetByName(SHEET_SIGNUP);
    const loginSheet = ss.getSheetByName(SHEET_LOGINS);

    // Parse incoming data (supports JSON text payload and form data)
    let payload = {};
    if (e && e.postData && e.postData.contents) {
      try {
        payload = JSON.parse(e.postData.contents);
      } catch (jsonErr) {
        payload = e.parameter || {};
      }
    } else if (e && e.parameter) {
      payload = e.parameter;
    }

    const action = (payload.action || "").toLowerCase().trim();

    // =========================================================================
    // ACTION: ANWAR AI PORTAL GLOBAL REGISTER & SYNC
    // =========================================================================
    if (action === "portal_register") {
      let portalSheet = ss.getSheetByName(SHEET_PORTAL);
      if (!portalSheet) {
        portalSheet = ss.insertSheet(SHEET_PORTAL);
        portalSheet.appendRow(["ID", "Name", "Email", "Mobile", "Level", "Course", "Fee", "Paid", "Approved", "ApprovalStatus", "Date", "Remuneration", "Ebook", "VideoClassAllowed", "RenewedAt", "ValidityDays", "ExpiresAt"]);
      }
      const st = payload.student || payload;
      const email = String(st.email || "").replace(/\s+/g, "").toLowerCase();
      const mobile = String(st.mobile || "").trim();
      const rows = portalSheet.getDataRange().getValues();
      let updatedRow = false;
      for (let i = 1; i < rows.length; i++) {
        if ((email && String(rows[i][2] || "").toLowerCase() === email) || (mobile && String(rows[i][3] || "").trim() === mobile)) {
          portalSheet.getRange(i + 1, 2, 1, 16).setValues([[
            st.name || rows[i][1], email || rows[i][2], mobile || rows[i][3], st.level || rows[i][4],
            st.course || rows[i][5], Number(st.fee ?? rows[i][6]), Number(st.paid ?? rows[i][7]),
            Boolean(st.approved), st.approvalStatus || rows[i][9], st.date || rows[i][10],
            st.remuneration || rows[i][11], st.ebook || rows[i][12], st.videoClassAllowed === true,
            st.renewedAt || rows[i][14] || "", Number(st.validityDays || rows[i][15] || 365), st.expiresAt || rows[i][16] || ""
          ]]);
          updatedRow = true;
          break;
        }
      }
      if (!updatedRow) {
        portalSheet.appendRow([
          st.id || ("STU-" + Date.now()),
          st.name || (email ? email.split("@")[0] : mobile),
          email,
          mobile,
          st.level || "",
          st.course || "AI Automation Mastery (90 Days)",
          Number(st.fee ?? 21500),
          Number(st.paid ?? 0),
          Boolean(st.approved),
          st.approvalStatus || "Pending",
          st.date || getFormattedTimestamp().slice(0, 10),
          st.remuneration || "Pending Approval",
          st.ebook || "Locked",
          st.videoClassAllowed === true,
          st.renewedAt || "",
          Number(st.validityDays || 365),
          st.expiresAt || ""
        ]);
      }

      // Send HTML Email with Direct Login Panel + Payment Button to User AND Separate Copy to mrahaman27@gmail.com
      if (payload.sendEmail !== false && email) {
        const directLoginUrl = payload.directLoginUrl || ("https://mdhossain7770h.github.io/anwar-ai-portal/?auto_login=1&email=" + encodeURIComponent(email) + "&mobile=" + encodeURIComponent(mobile) + "&level=" + encodeURIComponent(st.level || ""));
        const paymentUrl = payload.paymentUrl || "https://sites.google.com/view/massbd-payment/payment?authuser=1";
        const adminCopy = payload.adminCopyEmail || "mrahaman27@gmail.com";
        const htmlBody =
          '<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;background:#ffffff;">' +
            '<div style="background:#0f172a;color:#ffffff;padding:18px 24px;">' +
              '<h2 style="margin:0;color:#38bdf8;">ANWAR AI PORTAL</h2>' +
              '<p style="margin:4px 0 0;font-size:13px;color:#cbd5e1;">Registration Confirmation &amp; Direct Login Panel</p>' +
            '</div>' +
            '<div style="padding:22px 24px;color:#0f172a;">' +
              '<p style="font-size:15px;font-weight:bold;color:#065f46;background:#ecfdf5;border:1px solid #34d399;padding:12px 14px;border-radius:8px;">You can Login now and To Start Class pls Pay the Fees.</p>' +
              '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;margin:16px 0;">' +
                '<div style="font-size:12px;font-weight:bold;color:#475569;margin-bottom:8px;text-transform:uppercase;">Your Direct Login Panel</div>' +
                '<p style="margin:4px 0;font-size:14px;"><strong>Email / Login ID:</strong> ' + email + '</p>' +
                '<p style="margin:4px 0;font-size:14px;"><strong>Mobile No:</strong> ' + mobile + '</p>' +
                '<p style="margin:4px 0;font-size:14px;"><strong>Selected Level:</strong> ' + (st.level || "Member") + '</p>' +
                '<p style="margin:14px 0 0;"><a href="' + directLoginUrl + '" style="display:inline-block;background:#0284c7;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:8px;font-size:14px;">LOGIN NOW (Open Login Panel)</a></p>' +
              '</div>' +
              '<div style="margin:18px 0;text-align:center;">' +
                '<a href="' + paymentUrl + '" style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;font-weight:bold;padding:13px 28px;border-radius:8px;font-size:15px;">PAYMENT (Pay Fees to Start Class)</a>' +
              '</div>' +
              '<div style="background:#fdf2f8;border:1px solid #f9a8d4;border-radius:8px;padding:10px 14px;font-size:12px;color:#831843;margin-bottom:12px;">' +
                '<strong>bKash:</strong> +8801955375501 | <strong>Nagad:</strong> +8801854550184 | <strong>Bank A/C WhatsApp:</strong> +8801758871568' +
              '</div>' +
              '<p style="font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:12px;">Support WhatsApp: +8801955375501 | Admin Copy: ' + adminCopy + '</p>' +
            '</div>' +
          '</div>';
        try {
          MailApp.sendEmail({
            to: email,
            subject: "ANWAR AI PORTAL - You can Login now & Payment Details (" + email + ")",
            htmlBody: htmlBody
          });
        } catch (mailErr1) {}
        try {
          MailApp.sendEmail({
            to: adminCopy,
            subject: "New User Registered - ANWAR AI PORTAL: " + email + " (" + mobile + ")",
            htmlBody: '<p style="font-family:Arial,sans-serif;font-weight:bold;color:#0f172a;">Admin Copy — New User Registration Received:</p>' + htmlBody
          });
        } catch (mailErr2) {}
      }

      return createJsonResponse({ success: true, created: true });
    }

    // =========================================================================
    // ACTION: SIGN UP
    // =========================================================================
    if (action === "signup" || action === "register") {
      const studentId = (payload.studentId || "").trim() || ("AEH-2026-" + Math.floor(1000 + Math.random() * 9000));
      const fullName = (payload.fullName || "").trim();
      const email = (payload.email || "").trim().toLowerCase();
      const whatsapp = (payload.whatsapp || "").trim();
      const password = (payload.password || "").trim();
      const course = (payload.course || "MID LEVEL ENGLISH 1").trim();
      const fee = (payload.fee !== undefined ? payload.fee : "1500").toString().trim();
      const userAgent = (payload.userAgent || "Web Browser").trim();

      if (!fullName || !email || !password) {
        return createJsonResponse({
          success: false,
          message: "Please fill in all required fields (Full Name, Email, and Password)."
        });
      }

      // Check if email already exists in Students_SignUp
      const data = signupSheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        const rowEmail = (data[i][3] || "").toString().trim().toLowerCase();
        if (rowEmail === email) {
          return createJsonResponse({
            success: false,
            message: "This email (" + email + ") is already registered! Please switch to Student Login."
          });
        }
      }

      // Append row to Students_SignUp
      const timestamp = getFormattedTimestamp();
      signupSheet.appendRow([
        timestamp,
        studentId,
        fullName,
        email,
        whatsapp,
        password,
        course,
        fee,
        timestamp,
        "Active"
      ]);

      // Also record this initial registration event in Login_History
      loginSheet.appendRow([
        timestamp,
        studentId,
        email,
        "REGISTERED_AND_LOGGED_IN",
        userAgent,
        "New Student Registration via Portal (" + course + ")"
      ]);

      return createJsonResponse({
        success: true,
        message: "Registration successful! Welcome to Anwar English Learning Hub.",
        student: {
          id: studentId,
          fullName: fullName,
          email: email,
          whatsapp: whatsapp,
          course: course,
          fee: fee,
          registeredAt: timestamp
        }
      });
    }

    // =========================================================================
    // ACTION: LOGIN
    // =========================================================================
    if (action === "login") {
      const email = (payload.email || "").trim().toLowerCase();
      const password = (payload.password || "").trim();
      const userAgent = (payload.userAgent || "Web Browser").trim();
      const timestamp = getFormattedTimestamp();

      if (!email || !password) {
        return createJsonResponse({
          success: false,
          message: "Please enter both your registered email address and password."
        });
      }

      const data = signupSheet.getDataRange().getValues();
      let foundUser = null;

      for (let i = 1; i < data.length; i++) {
        const rowEmail = (data[i][3] || "").toString().trim().toLowerCase();
        if (rowEmail === email) {
          foundUser = {
            rowIndex: i + 1,
            timestamp: data[i][0],
            id: data[i][1],
            fullName: data[i][2],
            email: data[i][3],
            whatsapp: data[i][4],
            password: data[i][5],
            course: data[i][6],
            fee: data[i][7],
            status: data[i][9]
          };
          break;
        }
      }

      // 1. If email not found in sheet
      if (!foundUser) {
        loginSheet.appendRow([
          timestamp,
          "N/A",
          email,
          "FAILED_USER_NOT_FOUND",
          userAgent,
          "Attempted login with unregistered email"
        ]);

        return createJsonResponse({
          success: false,
          message: "No account found with email '" + email + "'. Please complete Course Sign Up first."
        });
      }

      // 2. Check password
      if (foundUser.password.toString().trim() !== password) {
        loginSheet.appendRow([
          timestamp,
          foundUser.id,
          email,
          "FAILED_INVALID_PASSWORD",
          userAgent,
          "Incorrect password attempt"
        ]);

        return createJsonResponse({
          success: false,
          message: "Incorrect password! Please verify your password and try again."
        });
      }

      // 3. Successful Login
      loginSheet.appendRow([
        timestamp,
        foundUser.id,
        email,
        "SUCCESS",
        userAgent,
        "Student portal successfully authenticated"
      ]);

      return createJsonResponse({
        success: true,
        message: "Login successful! Welcome back, " + foundUser.fullName + "!",
        student: {
          id: foundUser.id,
          fullName: foundUser.fullName,
          email: foundUser.email,
          whatsapp: foundUser.whatsapp,
          course: foundUser.course,
          fee: foundUser.fee,
          status: foundUser.status
        }
      });
    }

    // =========================================================================
    // ACTION: ADMIN CUSTOM / LIST SEND EMAIL (Single Email OR List of Emails)
    // =========================================================================
    if (action === "admin_send_email") {
      const rawRecipients = Array.isArray(payload.recipients)
        ? payload.recipients
        : String(payload.recipients || payload.to || "").split(/[\s,;]+/);
      const recipients = [];
      const seenRecipients = {};
      for (let i = 0; i < rawRecipients.length; i++) {
        const em = String(rawRecipients[i] || "").replace(/\s+/g, "").toLowerCase();
        if (em && em.indexOf("@") > 0 && !seenRecipients[em]) {
          seenRecipients[em] = true;
          recipients.push(em);
        }
      }
      const subject = String(payload.subject || "ANWAR AI PORTAL Notification").trim();
      const messageText = String(payload.messageText || payload.body || "").trim();
      if (recipients.length === 0 || !messageText) {
        return createJsonResponse({
          success: false,
          message: "Missing recipient email(s) or message text."
        });
      }

      const portalUrl = payload.portalUrl || "https://mdhossain7770h.github.io/anwar-ai-portal/";
      const paymentUrl = payload.paymentUrl || "https://sites.google.com/view/massbd-payment/payment?authuser=1";
      const includeButtons = payload.includePortalButtons !== false;
      const escapedMsgHtml = messageText
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\r?\n/g, "<br>");

      const buttonsHtml = includeButtons
        ? '<div style="margin:20px 0;text-align:center;">' +
            '<a href="' + portalUrl + '" style="display:inline-block;background:#0284c7;color:#ffffff;text-decoration:none;font-weight:bold;padding:11px 22px;border-radius:8px;font-size:14px;margin:4px;">OPEN PORTAL / LOGIN</a>' +
            '<a href="' + paymentUrl + '" style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;font-weight:bold;padding:11px 22px;border-radius:8px;font-size:14px;margin:4px;">PAYMENT</a>' +
          '</div>' +
          '<div style="background:#fdf2f8;border:1px solid #f9a8d4;border-radius:8px;padding:10px 14px;font-size:12px;color:#831843;margin-top:12px;">' +
            '<strong>bKash:</strong> +8801955375501 | <strong>Nagad:</strong> +8801854550184 | <strong>Bank A/C WhatsApp:</strong> +8801758871568' +
          '</div>'
        : "";

      const htmlBody =
        '<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;background:#ffffff;">' +
          '<div style="background:#0f172a;color:#ffffff;padding:16px 22px;">' +
            '<h2 style="margin:0;color:#38bdf8;">ANWAR AI PORTAL</h2>' +
            '<p style="margin:4px 0 0;font-size:12px;color:#cbd5e1;">Official Message from Admin</p>' +
          '</div>' +
          '<div style="padding:20px 22px;color:#0f172a;font-size:14px;line-height:1.65;">' +
            '<div>' + escapedMsgHtml + '</div>' +
            buttonsHtml +
            '<p style="font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:10px;margin-top:16px;">Support WhatsApp: +8801955375501</p>' +
          '</div>' +
        '</div>';

      let sentCount = 0;
      const failed = [];
      for (let i = 0; i < recipients.length; i++) {
        try {
          MailApp.sendEmail({
            to: recipients[i],
            subject: subject,
            body: messageText,
            htmlBody: htmlBody
          });
          sentCount++;
        } catch (sendErr) {
          failed.push({ email: recipients[i], error: sendErr.toString() });
        }
      }

      return createJsonResponse({
        success: sentCount > 0,
        sentCount: sentCount,
        totalRequested: recipients.length,
        failed: failed
      });
    }

    // Unknown action
    return createJsonResponse({
      success: false,
      message: "Unrecognized action: '" + action + "'. Valid actions are 'signup' and 'login'."
    });

  } catch (error) {
    return createJsonResponse({
      success: false,
      message: "Server error occurred while saving to Google Sheet: " + error.toString()
    });
  }
}

/**
 * Creates a CORS-friendly JSON output response for web browsers and AI Studio.
 */
function createJsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
