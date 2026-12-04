/**
 * ANIN — "Join the Network" registration backend (Google Apps Script).
 *
 * SETUP (once):
 *  1. Create a Google Sheet (e.g. "ANIN Network Registrations").
 *  2. In the sheet: Extensions → Apps Script. Paste this whole file, replacing the default code. Save.
 *  3. Deploy → New deployment → type "Web app".
 *       Execute as: Me
 *       Who has access: Anyone
 *     Click Deploy and authorise when asked.
 *  4. Copy the Web app URL (ends in /exec) and give it to Claude / paste it into
 *     anin/register.html as ANIN_SCRIPT_URL.
 *  5. After any later edit to this script: Deploy → Manage deployments → edit → New version.
 */

const SHEET_NAME   = 'ANIN Network';
const NOTIFY_EMAIL = 'theteam@heaveventures.com'; // set to '' to disable notification emails
const HEADERS = [
  'Timestamp', 'Source', 'First name', 'Last name', 'Email', 'Phone',
  'Organisation', 'Role', 'Interested in', 'Notes', 'Duplicate email?'
];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    // The site sends JSON as text/plain, so it always arrives in postData.contents.
    const raw = (e && e.postData && e.postData.contents) || '{}';
    let d;
    try { d = JSON.parse(raw); } catch (err) { d = (e && e.parameter) || {}; }

    const clean = v => String(v == null ? '' : v).trim().slice(0, 2000);
    const email = clean(d.email).toLowerCase();
    if (!email || !clean(d.first_name)) {
      return json({ ok: false, error: 'Missing required fields' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_NAME);
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    }

    // Flag (but still keep) repeat sign-ups from the same email.
    let duplicate = '';
    const last = sheet.getLastRow();
    if (last > 1) {
      const emails = sheet.getRange(2, 5, last - 1, 1).getValues().flat();
      if (emails.map(x => String(x).toLowerCase()).includes(email)) duplicate = 'Yes';
    }

    sheet.appendRow([
      new Date(), clean(d.source) || 'anin', clean(d.first_name), clean(d.last_name),
      email, clean(d.phone), clean(d.organisation), clean(d.role),
      clean(d.interest), clean(d.notes), duplicate
    ]);

    if (NOTIFY_EMAIL) {
      MailApp.sendEmail({
        to: NOTIFY_EMAIL,
        subject: 'New ANIN registration: ' + clean(d.first_name) + ' ' + clean(d.last_name) +
                 (clean(d.organisation) ? ' (' + clean(d.organisation) + ')' : ''),
        body: HEADERS.slice(2, 10).map((h, i) => h + ': ' +
              clean(d[['first_name','last_name','email','phone','organisation','role','interest','notes'][i]])).join('\n') +
              '\n\nOpen the sheet: ' + ss.getUrl()
      });
    }
    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}

// Visiting the URL in a browser confirms the deployment is live.
function doGet() { return json({ ok: true, service: 'ANIN registration' }); }

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
