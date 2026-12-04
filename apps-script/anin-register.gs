/**
 * ANIN registration backend (Google Apps Script), used by:
 *   - anin.heaveventures.com/register        -> tab "ANIN Network"
 *   - anin.heaveventures.com/events/vaasa27  -> tab "Vaasa 2027"  (source starts with "anin-vaasa")
 *
 * SETUP (once):  paste into Extensions -> Apps Script of the registrations Sheet, then
 *   Deploy -> New deployment -> Web app -> Execute as: Me, Access: Anyone.
 * AFTER ANY EDIT: Deploy -> Manage deployments -> pencil -> Version: New version -> Deploy.
 * (The /exec URL stays the same.)
 */

const NOTIFY_EMAIL = 'theteam@heaveventures.com'; // '' disables notification emails

const NETWORK = {
  sheet: 'ANIN Network',
  headers: ['Timestamp', 'Source', 'First name', 'Last name', 'Email', 'Phone',
            'Organisation', 'Role', 'Interested in', 'Notes', 'Duplicate email?'],
  row: (d, c, dup) => [new Date(), c(d.source) || 'anin', c(d.first_name), c(d.last_name),
            c(d.email).toLowerCase(), c(d.phone), c(d.organisation), c(d.role),
            c(d.interest), c(d.notes), dup],
  emailCol: 5,
  subject: (d, c) => 'New ANIN registration: ' + c(d.first_name) + ' ' + c(d.last_name) +
            (c(d.organisation) ? ' (' + c(d.organisation) + ')' : ''),
  fields: ['first_name', 'last_name', 'email', 'phone', 'organisation', 'role', 'interest', 'notes']
};

const VAASA = {
  sheet: 'Vaasa 2027',
  headers: ['Timestamp', 'Package', 'First name', 'Last name', 'Email', 'Phone', 'Organisation',
            'Job title', 'Delegate type', 'Country', 'Notes', 'Duplicate email?', 'Status'],
  row: (d, c, dup) => [new Date(), c(d.package), c(d.first_name), c(d.last_name),
            c(d.email).toLowerCase(), c(d.phone), c(d.organisation), c(d.job_title),
            c(d.delegate_type), c(d.country), c(d.notes), dup, 'New'],
  emailCol: 5,
  subject: (d, c) => 'Vaasa 2027 registration: ' + c(d.first_name) + ' ' + c(d.last_name) +
            ' (' + c(d.package) + ')',
  fields: ['package', 'first_name', 'last_name', 'email', 'phone', 'organisation',
           'job_title', 'delegate_type', 'country', 'notes']
};

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    // The site sends JSON as text/plain, so it always arrives in postData.contents.
    const raw = (e && e.postData && e.postData.contents) || '{}';
    let d;
    try { d = JSON.parse(raw); } catch (err) { d = (e && e.parameter) || {}; }

    const c = v => String(v == null ? '' : v).trim().slice(0, 2000);
    const cfg = c(d.source).indexOf('anin-vaasa') === 0 ? VAASA : NETWORK;
    const email = c(d.email).toLowerCase();
    if (!email || !c(d.first_name)) return json({ ok: false, error: 'Missing required fields' });

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(cfg.sheet);
    if (!sheet) {
      sheet = ss.insertSheet(cfg.sheet);
      sheet.appendRow(cfg.headers);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, cfg.headers.length).setFontWeight('bold');
    }

    // Flag (but keep) repeat sign-ups from the same email.
    let dup = '';
    const last = sheet.getLastRow();
    if (last > 1) {
      const emails = sheet.getRange(2, cfg.emailCol, last - 1, 1).getValues().flat();
      if (emails.map(x => String(x).toLowerCase()).includes(email)) dup = 'Yes';
    }

    sheet.appendRow(cfg.row(d, c, dup));

    if (NOTIFY_EMAIL) {
      MailApp.sendEmail({
        to: NOTIFY_EMAIL,
        subject: cfg.subject(d, c),
        body: cfg.fields.map(f => f + ': ' + c(d[f])).join('\n') + '\n\nOpen the sheet: ' + ss.getUrl()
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
